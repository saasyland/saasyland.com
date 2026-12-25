import { env } from "cloudflare:workers"

import * as zod from "zod"

import { githubApi } from "~/src/platform/testing/mocks/auth.providers"
import { refuse } from "~/src/platform/testing/mocks/provider-response"
import type { ProviderDouble } from "~/src/platform/testing/mocks/providers"

import {
  GITHUB_API_ORIGIN,
  type GITHUB_CHECK_CONCLUSIONS,
  GITHUB_FILE_MODE,
  GITHUB_MAIN_BRANCH,
  GITHUB_PULL_REQUEST_STATE,
  GITHUB_REPOSITORY,
} from "~/src/integrations/github/github.constants"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

const SHA_LENGTH = 40
const TOKEN_LIFETIME_MS = 3_600_000
const REPOSITORY = `/repos/${GITHUB_REPOSITORY.OWNER}/${GITHUB_REPOSITORY.NAME}`
const RAW_CONTENT = "application/vnd.github.raw+json"
const BEARER = /^Bearer (?<credential>\S+)$/u
const ROUTE = {
  BRANCH: new RegExp(`^${REPOSITORY}/git/ref(?:s)?/heads/(?<branch>.+)$`, "u"),
  CHECK_RUNS: new RegExp(String.raw`^${REPOSITORY}/commits/(?<sha>[\da-f]{40})/check-runs$`, "u"),
  COMMIT: new RegExp(String.raw`^${REPOSITORY}/git/commits/(?<sha>[\da-f]{40})$`, "u"),
  COMMITS: `${REPOSITORY}/git/commits`,
  CONTENTS: new RegExp(`^${REPOSITORY}/contents/(?<path>.+)$`, "u"),
  PULLS: `${REPOSITORY}/pulls`,
  REFS: `${REPOSITORY}/git/refs`,
  TOKEN: /^\/app\/installations\/(?<installation>\d+)\/access_tokens$/u,
  TREES: `${REPOSITORY}/git/trees`,
} as const

const treeEntrySchema = zod.strictObject({
  content: zod.string(),
  mode: zod.literal(GITHUB_FILE_MODE),
  path: zod.string().min(1),
  type: zod.literal("blob"),
})
const treeSchema = zod.strictObject({ base_tree: zod.string(), tree: zod.array(treeEntrySchema).min(1) })
const commitSchema = zod.strictObject({ message: zod.string().min(1), parents: zod.array(zod.string()).length(1), tree: zod.string() })
const createReferenceSchema = zod.strictObject({ ref: zod.string().startsWith("refs/heads/"), sha: zod.string() })
const moveReferenceSchema = zod.strictObject({ force: zod.literal(false), sha: zod.string() })
const pullRequestSchema = zod.strictObject({
  base: zod.literal(GITHUB_MAIN_BRANCH),
  body: zod.string().min(1),
  head: zod.string().min(1),
  title: zod.string().min(1),
})
const tokenRequestSchema = zod.strictObject({ repositories: zod.tuple([zod.literal(GITHUB_REPOSITORY.NAME)]) })
const jwtSchema = zod.object({ exp: zod.number(), iat: zod.number(), iss: zod.string() })
const appSecretsSchema = zod.object({
  GITHUB_APP_ID: zod.string(),
  GITHUB_APP_INSTALLATION_ID: zod.string(),
  GITHUB_APP_PRIVATE_KEY: zod.string(),
})

const appSecrets = () => appSecretsSchema.parse(env)

export interface GitHubCommit {
  readonly message: string
  readonly parent: string
  readonly tree: string
}

export interface GitHubDoublePullRequest {
  readonly body: string
  readonly branch: string
  readonly number: number
  readonly state: (typeof GITHUB_PULL_REQUEST_STATE)[keyof typeof GITHUB_PULL_REQUEST_STATE]
  readonly title: string
  mergedAt: string | null
}

export interface GitHubDoubleCheckRun {
  readonly conclusion: (typeof GITHUB_CHECK_CONCLUSIONS)[number] | null
  readonly name: string
}

const trees = new Map<string, ReadonlyMap<string, string>>()
const commits = new Map<string, GitHubCommit>()
const branches = new Map<string, string>()
const pulls: GitHubDoublePullRequest[] = []
const checkRuns = new Map<string, readonly GitHubDoubleCheckRun[]>()
const tokens = new Set<string>()
const failures: number[] = []
let objects = 0

const nextSha = (): string => {
  objects += 1

  return objects.toString(16).padStart(SHA_LENGTH, "0")
}

const commitTree = ({
  files,
  message,
  parent = "",
}: {
  readonly files: ReadonlyMap<string, string>
  readonly message: string
  readonly parent?: string
}) => {
  const tree = nextSha()
  trees.set(tree, files)
  const sha = nextSha()
  commits.set(sha, { message, parent, tree })

  return sha
}

const resetGitHub = (): void => {
  trees.clear()
  commits.clear()
  branches.clear()
  pulls.length = 0
  checkRuns.clear()
  tokens.clear()
  failures.length = 0
  objects = 0
  branches.set(GITHUB_MAIN_BRANCH, commitTree({ files: new Map(), message: "initial" }))
}

resetGitHub()

export const seedGitHubFiles = ({
  branch = GITHUB_MAIN_BRANCH,
  files,
}: {
  readonly branch?: string
  readonly files: Readonly<Record<string, string>>
}): string => {
  const head = branches.get(branch) ?? branches.get(GITHUB_MAIN_BRANCH) ?? ""
  const base = trees.get(commits.get(head)?.tree ?? "") ?? new Map<string, string>()
  const sha = commitTree({ files: new Map([...base, ...Object.entries(files)]), message: `seed ${branch}`, parent: head })
  branches.set(branch, sha)

  return sha
}

export const gitHubFilesAt = (reference: string): ReadonlyMap<string, string> | undefined => {
  const sha = branches.get(reference) ?? reference

  return trees.get(commits.get(sha)?.tree ?? "")
}

export const gitHubBranches = (): ReadonlyMap<string, string> => branches

export const gitHubCommit = (sha: string): GitHubCommit | undefined => commits.get(sha)

export const gitHubPullRequests = (): readonly GitHubDoublePullRequest[] => pulls

export const setGitHubCheckRuns = ({ runs, sha }: { readonly runs: readonly GitHubDoubleCheckRun[]; readonly sha: string }): void => {
  checkRuns.set(sha, runs)
}

export const failNextGitHubBranchMove = (status: number): void => {
  failures.push(status)
}

export const mergeGitHubPullRequest = (number: number): void => {
  const pullRequest = pulls.find((candidate) => candidate.number === number)
  if (pullRequest) {
    pullRequest.mergedAt = new Date().toISOString()
  }
}

const refuseRequest = ({ reason, status }: { readonly reason: string; readonly status: number }): Response =>
  refuse({ body: { message: reason }, reason, status })

const notFound = (): Response => Response.json({ message: "Not Found" }, { status: HTTP_STATUS.NOT_FOUND })

const decodeBase64 = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), (character) => Number(character.codePointAt(0)))

const base64Url = (bytes: ArrayBuffer): string =>
  btoa(String.fromCodePoint(...new Uint8Array(bytes)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")

const expectedSignature = async (unsigned: string): Promise<string> => {
  const algorithm = { hash: "SHA-256", name: "RSASSA-PKCS1-v1_5" }
  const key = await crypto.subtle.importKey("pkcs8", decodeBase64(appSecrets().GITHUB_APP_PRIVATE_KEY), algorithm, false, ["sign"])

  return base64Url(await crypto.subtle.sign(algorithm, key, new TextEncoder().encode(unsigned)))
}

const claimsOf = (payload: string) => {
  const json = new TextDecoder().decode(decodeBase64(payload.replaceAll("-", "+").replaceAll("_", "/")))

  return jwtSchema.safeParse(JSON.parse(json)).data
}

const isValidAppJwt = async (jwt: string): Promise<boolean> => {
  const [header = "", payload = "", signature = ""] = jwt.split(".")
  const claims = claimsOf(payload)
  const now = Date.now() / MILLISECONDS_PER_SECOND
  const isSigned = signature === (await expectedSignature(`${header}.${payload}`))

  return isSigned && claims?.iss === appSecrets().GITHUB_APP_ID && claims.iat <= now && claims.exp > now
}

const credentialOf = (request: Request): string => BEARER.exec(request.headers.get("authorization") ?? "")?.groups?.["credential"] ?? ""

const issueToken = async ({ installation, request }: { readonly installation: string; readonly request: Request }) => {
  if (installation !== appSecrets().GITHUB_APP_INSTALLATION_ID || !(await isValidAppJwt(credentialOf(request)))) {
    return refuseRequest({ reason: "the app JWT or the installation is not valid", status: HTTP_STATUS.UNAUTHORIZED })
  }

  if (tokenRequestSchema.safeParse(await request.json()).success) {
    const token = `ghs_${nextSha()}`
    tokens.add(token)

    return Response.json({ expires_at: new Date(Date.now() + TOKEN_LIFETIME_MS).toISOString(), token }, { status: HTTP_STATUS.CREATED })
  }

  return refuseRequest({ reason: "an installation token is scoped to the one repository", status: HTTP_STATUS.UNPROCESSABLE_CONTENT })
}

const pullRequestJson = (pullRequest: GitHubDoublePullRequest) => ({
  head: { sha: branches.get(pullRequest.branch) ?? "" },
  html_url: `${APP_GITHUB_URL}/pull/${String(pullRequest.number)}`,
  merged_at: pullRequest.mergedAt,
  number: pullRequest.number,
  state: pullRequest.state,
})

const isAncestor = ({ ancestor, sha }: { readonly ancestor: string; readonly sha: string }): boolean =>
  sha.length > 0 && (sha === ancestor || isAncestor({ ancestor, sha: commits.get(sha)?.parent ?? "" }))

const readContents = ({ path, request, url }: { readonly path: string; readonly request: Request; readonly url: URL }): Response => {
  const files = gitHubFilesAt(url.searchParams.get("ref") ?? GITHUB_MAIN_BRANCH) ?? new Map<string, string>()

  const file = decodeURIComponent(path)
  if (files.has(file) && request.headers.get("accept") === RAW_CONTENT) {
    return new Response(files.get(file))
  }

  return notFound()
}

const createTree = async (request: Request) => {
  const body = treeSchema.safeParse(await request.json())

  const base = trees.get(commits.get(body.data?.base_tree ?? "")?.tree ?? "") ?? trees.get(body.data?.base_tree ?? "")
  if (body.success && base) {
    const sha = nextSha()
    trees.set(sha, new Map([...base, ...body.data.tree.map(({ content, path }) => [path, content] as const)]))

    return Response.json({ sha }, { status: HTTP_STATUS.CREATED })
  }

  return refuseRequest({ reason: "the tree needs a known base tree and blob entries", status: HTTP_STATUS.UNPROCESSABLE_CONTENT })
}

const createCommit = async (request: Request) => {
  const body = commitSchema.safeParse(await request.json())

  const [parent = ""] = body.data?.parents ?? []
  if (body.success && trees.has(body.data.tree) && commits.has(parent)) {
    const sha = nextSha()
    commits.set(sha, { message: body.data.message, parent, tree: body.data.tree })

    return Response.json({ sha }, { status: HTTP_STATUS.CREATED })
  }

  return refuseRequest({ reason: "the commit needs a known tree and one known parent", status: HTTP_STATUS.UNPROCESSABLE_CONTENT })
}

const createReference = async (request: Request) => {
  const body = createReferenceSchema.safeParse(await request.json())

  const branch = body.data?.ref.slice("refs/heads/".length) ?? ""
  if (!body.success || branches.has(branch) || !commits.has(body.data.sha)) {
    return refuseRequest({ reason: "Reference already exists or names an unknown commit", status: HTTP_STATUS.UNPROCESSABLE_CONTENT })
  }

  branches.set(branch, body.data.sha)

  return Response.json({ object: { sha: body.data.sha }, ref: body.data.ref }, { status: HTTP_STATUS.CREATED })
}

const moveReference = async ({ branch, request }: { readonly branch: string; readonly request: Request }) => {
  const [refusal] = failures.splice(0, 1).map((status) => refuseRequest({ reason: "the test asked the next branch move to fail", status }))
  if (refusal) {
    return refusal
  }

  const body = moveReferenceSchema.safeParse(await request.json())

  if (body.success && isAncestor({ ancestor: branches.get(branch) ?? "", sha: body.data.sha })) {
    branches.set(branch, body.data.sha)

    return Response.json({ object: { sha: body.data.sha } })
  }

  return refuseRequest({ reason: "Update is not a fast forward", status: HTTP_STATUS.UNPROCESSABLE_CONTENT })
}

const createPullRequest = async (request: Request) => {
  const body = pullRequestSchema.safeParse(await request.json())

  const branch = body.data?.head ?? ""
  if (
    !body.success ||
    !branches.has(branch) ||
    pulls.some((pull) => pull.branch === branch && pull.state === GITHUB_PULL_REQUEST_STATE.OPEN)
  ) {
    return refuseRequest({
      reason: "A pull request needs a pushed branch with no open pull request",
      status: HTTP_STATUS.UNPROCESSABLE_CONTENT,
    })
  }

  const pullRequest: GitHubDoublePullRequest = {
    body: body.data.body,
    branch,
    mergedAt: null,
    number: pulls.length + 1,
    state: GITHUB_PULL_REQUEST_STATE.OPEN,
    title: body.data.title,
  }
  pulls.push(pullRequest)

  return Response.json(pullRequestJson(pullRequest), { status: HTTP_STATUS.CREATED })
}

const listPullRequests = (url: URL): Response => {
  const branch = url.searchParams.get("head")?.slice(`${GITHUB_REPOSITORY.OWNER}:`.length)

  return Response.json(
    pulls
      .filter((pull) => pull.branch === branch)
      .toReversed()
      .map((pull) => pullRequestJson(pull)),
  )
}

const listCheckRuns = (sha: string): Response => {
  const runs = (checkRuns.get(sha) ?? []).map(({ conclusion, name }) => ({
    conclusion,
    html_url: `${APP_GITHUB_URL}/runs/${name}`,
    name,
  }))

  return Response.json({ check_runs: runs, total_count: runs.length })
}

const pathValue = ({ name, pathname, route }: { readonly name: string; readonly pathname: string; readonly route: RegExp }): string =>
  route.exec(pathname)?.groups?.[name] ?? ""

const respondToRead = ({ request, url }: { readonly request: Request; readonly url: URL }) => {
  const { pathname } = url
  const contents = pathValue({ name: "path", pathname, route: ROUTE.CONTENTS })
  const branch = pathValue({ name: "branch", pathname, route: ROUTE.BRANCH })
  const commit = pathValue({ name: "sha", pathname, route: ROUTE.COMMIT })
  const runs = pathValue({ name: "sha", pathname, route: ROUTE.CHECK_RUNS })

  if (contents.length > 0) {
    return readContents({ path: contents, request, url })
  }

  if (branch.length > 0) {
    const sha = branches.get(decodeURIComponent(branch)) ?? ""

    return sha.length > 0 ? Response.json({ object: { sha } }) : notFound()
  }

  if (commit.length > 0) {
    const found = commits.get(commit)

    return found ? Response.json({ sha: commit, tree: { sha: found.tree } }) : notFound()
  }

  if (runs.length > 0) {
    return listCheckRuns(runs)
  }

  if (pathname === ROUTE.PULLS) {
    return listPullRequests(url)
  }

  return refuseRequest({ reason: `the GitHub double does not serve GET ${pathname}`, status: HTTP_STATUS.NOT_FOUND })
}

const WRITES = new Map<string, ProviderDouble["respond"]>([
  [ROUTE.COMMITS, createCommit],
  [ROUTE.PULLS, createPullRequest],
  [ROUTE.REFS, createReference],
  [ROUTE.TREES, createTree],
])

const respondToRepository = async ({ request, url }: { readonly request: Request; readonly url: URL }) => {
  const branch = pathValue({ name: "branch", pathname: url.pathname, route: ROUTE.BRANCH })
  const write = WRITES.get(url.pathname)
  if (request.method === HTTP_METHOD.GET) {
    return respondToRead({ request, url })
  }

  if (request.method === HTTP_METHOD.PATCH && branch.length > 0) {
    return moveReference({ branch: decodeURIComponent(branch), request })
  }

  if (request.method === HTTP_METHOD.POST && write) {
    return write(request)
  }

  return refuseRequest({ reason: `the GitHub double does not serve ${request.method} ${url.pathname}`, status: HTTP_STATUS.NOT_FOUND })
}

const respond = async (request: Request) => {
  const url = new URL(request.url)
  const installation = pathValue({ name: "installation", pathname: url.pathname, route: ROUTE.TOKEN })

  if (request.method === HTTP_METHOD.POST && installation.length > 0) {
    return issueToken({ installation, request })
  }

  if (tokens.has(credentialOf(request))) {
    return respondToRepository({ request, url })
  }

  return githubApi.respond(request)
}

export const GITHUB_PROVIDER_DOUBLES = [
  { origin: GITHUB_API_ORIGIN, reset: resetGitHub, respond },
] as const satisfies readonly ProviderDouble[]
