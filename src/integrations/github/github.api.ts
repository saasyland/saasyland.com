import * as zod from "zod"

import { githubHeaders, installationToken } from "~/src/integrations/github/github.auth"
import type { GitHubAppCredentials } from "~/src/integrations/github/github.config"
import {
  GITHUB_CHECK_CONCLUSIONS,
  GITHUB_FILE_MODE,
  GITHUB_MAIN_BRANCH,
  GITHUB_PULL_REQUEST_STATES,
  GITHUB_REPOSITORY,
  GITHUB_REPOSITORY_API_URL,
  GITHUB_REQUEST_TIMEOUT_MS,
} from "~/src/integrations/github/github.constants"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

const RAW_CONTENT = "application/vnd.github.raw+json"

const CHECK_RUNS_PAGE_SIZE = 100

const shaSchema = zod.string().regex(/^[\da-f]{40}$/u)

const referenceSchema = zod.object({ object: zod.object({ sha: shaSchema }) })

const objectSchema = zod.object({ sha: shaSchema })

const commitSchema = zod.object({ sha: shaSchema, tree: objectSchema })

const pullRequestSchema = zod
  .object({
    head: objectSchema,
    html_url: zod.url(),
    merged_at: zod.iso.datetime().nullable(),
    number: zod.int().positive(),
    state: zod.enum(GITHUB_PULL_REQUEST_STATES),
  })
  .transform(({ head, html_url: url, merged_at: mergedAt, number, state }) => ({
    head: head.sha,
    isMerged: mergedAt !== null,
    number,
    state,
    url,
  }))

const checkRunSchema = zod.object({
  conclusion: zod.enum(GITHUB_CHECK_CONCLUSIONS).nullable(),
  html_url: zod.url(),
  name: zod.string(),
})

const checkRunsSchema = zod.object({ check_runs: zod.array(checkRunSchema) })

export type GitHubPullRequest = zod.output<typeof pullRequestSchema>

export type GitHubCheckRun = zod.output<typeof checkRunSchema>

export interface GitHubFile {
  readonly content: string
  readonly path: string
}

export class GitHubRequestError extends Error {
  public readonly status: number

  public constructor(request: string, status: number) {
    super(`GitHub answered ${request} with ${String(status)}`)
    this.name = "GitHubRequestError"
    this.status = status
  }
}

interface GitHubRequest {
  readonly accept?: string
  readonly body?: object
  readonly method?: string
  readonly path: string
}

const encodePath = (path: string): string =>
  path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")

const send = async ({
  credentials,
  gitHubRequest: { accept, body, method = HTTP_METHOD.GET, path },
}: {
  readonly credentials: GitHubAppCredentials
  readonly gitHubRequest: GitHubRequest
}): Promise<Response> => {
  const headers = githubHeaders(`Bearer ${await installationToken(credentials)}`)
  const response = await fetch(`${GITHUB_REPOSITORY_API_URL}${path}`, {
    ...(body !== undefined && { body: JSON.stringify(body) }),
    headers: { ...headers, ...(accept !== undefined && { accept }) },
    method,
    signal: AbortSignal.timeout(GITHUB_REQUEST_TIMEOUT_MS),
  })

  if (!response.ok && response.status !== HTTP_STATUS.NOT_FOUND) {
    throw new GitHubRequestError(`${method} ${path}`, response.status)
  }

  return response
}

const isFound = (response: Response): boolean => response.status !== HTTP_STATUS.NOT_FOUND

const sendFound = async ({
  credentials,
  request,
}: {
  readonly credentials: GitHubAppCredentials
  readonly request: GitHubRequest
}): Promise<Response> => {
  const response = await send({ credentials, gitHubRequest: request })

  if (!isFound(response)) {
    throw new GitHubRequestError(`${request.method ?? HTTP_METHOD.GET} ${request.path}`, response.status)
  }

  return response
}

export const readRepositoryFile = async ({
  credentials,
  path,
  ref,
}: {
  readonly credentials: GitHubAppCredentials
  readonly path: string
  readonly ref: string
}): Promise<string | undefined> => {
  const response = await send({
    credentials,
    gitHubRequest: { accept: RAW_CONTENT, path: `/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}` },
  })

  const [content] = isFound(response) ? [await response.text()] : []

  return content
}

export const branchHead = async ({
  branch,
  credentials,
}: {
  readonly branch: string
  readonly credentials: GitHubAppCredentials
}): Promise<string | undefined> => {
  const response = await send({ credentials, gitHubRequest: { path: `/git/ref/heads/${encodePath(branch)}` } })

  return referenceSchema.safeParse(isFound(response) && (await response.json())).data?.object.sha
}

export const mainHead = async (credentials: GitHubAppCredentials): Promise<string> => {
  const response = await sendFound({ credentials, request: { path: `/git/ref/heads/${GITHUB_MAIN_BRANCH}` } })

  return referenceSchema.parse(await response.json()).object.sha
}

export const commitFiles = async ({
  credentials,
  files,
  message,
  parent,
}: {
  readonly credentials: GitHubAppCredentials
  readonly files: readonly GitHubFile[]
  readonly message: string
  readonly parent: string
}): Promise<string> => {
  const baseResponse = await sendFound({ credentials, request: { path: `/git/commits/${parent}` } })
  const base = commitSchema.parse(await baseResponse.json())
  const treeResponse = await sendFound({
    credentials,
    request: {
      body: {
        base_tree: base.tree.sha,
        tree: files.map(({ content, path }) => ({ content, mode: GITHUB_FILE_MODE, path, type: "blob" })),
      },
      method: HTTP_METHOD.POST,
      path: "/git/trees",
    },
  })
  const tree = objectSchema.parse(await treeResponse.json())
  const commitResponse = await sendFound({
    credentials,
    request: {
      body: { message, parents: [parent], tree: tree.sha },
      method: HTTP_METHOD.POST,
      path: "/git/commits",
    },
  })
  const commit = objectSchema.parse(await commitResponse.json())

  return commit.sha
}

export const createBranch = async ({
  branch,
  credentials,
  sha,
}: {
  readonly branch: string
  readonly credentials: GitHubAppCredentials
  readonly sha: string
}) => {
  await sendFound({ credentials, request: { body: { ref: `refs/heads/${branch}`, sha }, method: HTTP_METHOD.POST, path: "/git/refs" } })
}

export const moveBranch = async ({
  branch,
  credentials,
  sha,
}: {
  readonly branch: string
  readonly credentials: GitHubAppCredentials
  readonly sha: string
}) => {
  await sendFound({
    credentials,
    request: { body: { force: false, sha }, method: HTTP_METHOD.PATCH, path: `/git/refs/heads/${encodePath(branch)}` },
  })
}

export const findPullRequest = async ({
  branch,
  credentials,
}: {
  readonly branch: string
  readonly credentials: GitHubAppCredentials
}): Promise<GitHubPullRequest | undefined> => {
  const head = encodeURIComponent(`${GITHUB_REPOSITORY.OWNER}:${branch}`)
  const response = await sendFound({ credentials, request: { path: `/pulls?head=${head}&state=all&per_page=1` } })
  const [pullRequest] = zod.array(pullRequestSchema).parse(await response.json())

  return pullRequest
}

export const createPullRequest = async ({
  body,
  branch,
  credentials,
  title,
}: {
  readonly body: string
  readonly branch: string
  readonly credentials: GitHubAppCredentials
  readonly title: string
}): Promise<GitHubPullRequest> => {
  const response = await sendFound({
    credentials,
    request: {
      body: { base: GITHUB_MAIN_BRANCH, body, head: branch, title },
      method: HTTP_METHOD.POST,
      path: "/pulls",
    },
  })

  return pullRequestSchema.parse(await response.json())
}

export const checkRuns = async ({
  credentials,
  sha,
}: {
  readonly credentials: GitHubAppCredentials
  readonly sha: string
}): Promise<GitHubCheckRun[]> => {
  const response = await sendFound({
    credentials,
    request: { path: `/commits/${sha}/check-runs?per_page=${String(CHECK_RUNS_PAGE_SIZE)}` },
  })

  return checkRunsSchema.parse(await response.json()).check_runs
}
