import { githubHeaders, installationToken } from "~/src/integrations/github/github.auth"
import { GITHUB } from "~/src/integrations/github/github.constants"
import type { Github } from "~/src/integrations/github/github.types"
import { githubZodSchemas } from "~/src/integrations/github/github.zod"

import { HTTP } from "~/src/modules/_core/constants/http"

export class GitHubRequestError extends Error {
  public readonly status: number

  public constructor(request: string, status: number) {
    super(`GitHub answered ${request} with ${status}`)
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
  gitHubRequest: { accept = GITHUB.API.HEADERS.accept, body, method = HTTP.METHOD.GET, path },
}: {
  readonly credentials: Github["appCredentials"]
  readonly gitHubRequest: GitHubRequest
}): Promise<Response> => {
  const headers = githubHeaders(`Bearer ${await installationToken(credentials)}`)
  const response = await fetch(`${GITHUB.API.ORIGIN}${GITHUB.API.REPOSITORY_PATH}${path}`, {
    ...(body && { body: JSON.stringify(body) }),
    headers: { ...headers, accept },
    method,
    signal: AbortSignal.timeout(GITHUB.REQUEST_TIMEOUT_MS),
  })

  if (response.ok || response.status === HTTP.STATUS.NOT_FOUND) {
    return response
  }

  throw new GitHubRequestError(`${method} ${path}`, response.status)
}

const isFound = (response: Response): boolean => response.status !== HTTP.STATUS.NOT_FOUND

const sendFound = async ({
  credentials,
  request,
}: {
  readonly credentials: Github["appCredentials"]
  readonly request: GitHubRequest
}): Promise<Response> => {
  const response = await send({ credentials, gitHubRequest: request })

  if (isFound(response)) {
    return response
  }

  throw new GitHubRequestError(`${request.method ?? HTTP.METHOD.GET} ${request.path}`, response.status)
}

export const readRepositoryFile = async ({
  credentials,
  path,
  ref,
}: {
  readonly credentials: Github["appCredentials"]
  readonly path: string
  readonly ref: string
}): Promise<string | undefined> => {
  const response = await send({
    credentials,
    gitHubRequest: { accept: GITHUB.RAW_CONTENT_TYPE, path: `/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}` },
  })

  const [content] = isFound(response) ? [await response.text()] : []

  return content
}

export const branchHead = async ({
  branch,
  credentials,
}: {
  readonly branch: string
  readonly credentials: Github["appCredentials"]
}): Promise<string | undefined> => {
  const response = await send({ credentials, gitHubRequest: { path: `/git/ref/heads/${encodePath(branch)}` } })

  return githubZodSchemas.reference.safeParse(isFound(response) && (await response.json())).data?.object.sha
}

export const mainHead = async (credentials: Github["appCredentials"]): Promise<string> => {
  const response = await sendFound({ credentials, request: { path: `/git/ref/heads/${GITHUB.MAIN_BRANCH}` } })

  return githubZodSchemas.reference.parse(await response.json()).object.sha
}

export const commitFiles = async ({
  credentials,
  files,
  message,
  parent,
}: {
  readonly credentials: Github["appCredentials"]
  readonly files: readonly {
    readonly content: string
    readonly path: string
  }[]
  readonly message: string
  readonly parent: string
}): Promise<string> => {
  const baseResponse = await sendFound({ credentials, request: { path: `/git/commits/${parent}` } })
  const base = githubZodSchemas.commit.parse(await baseResponse.json())
  const treeResponse = await sendFound({
    credentials,
    request: {
      body: {
        base_tree: base.tree.sha,
        tree: files.map(({ content, path }) => ({ content, mode: GITHUB.FILE_MODE, path, type: "blob" })),
      },
      method: HTTP.METHOD.POST,
      path: "/git/trees",
    },
  })
  const tree = githubZodSchemas.object.parse(await treeResponse.json())
  const commitResponse = await sendFound({
    credentials,
    request: {
      body: { message, parents: [parent], tree: tree.sha },
      method: HTTP.METHOD.POST,
      path: "/git/commits",
    },
  })
  const commit = githubZodSchemas.object.parse(await commitResponse.json())

  return commit.sha
}

export const createBranch = async ({
  branch,
  credentials,
  sha,
}: {
  readonly branch: string
  readonly credentials: Github["appCredentials"]
  readonly sha: string
}) => {
  await sendFound({ credentials, request: { body: { ref: `refs/heads/${branch}`, sha }, method: HTTP.METHOD.POST, path: "/git/refs" } })
}

export const moveBranch = async ({
  branch,
  credentials,
  sha,
}: {
  readonly branch: string
  readonly credentials: Github["appCredentials"]
  readonly sha: string
}) => {
  await sendFound({
    credentials,
    request: { body: { force: false, sha }, method: HTTP.METHOD.PATCH, path: `/git/refs/heads/${encodePath(branch)}` },
  })
}

export const findPullRequest = async ({
  branch,
  credentials,
}: {
  readonly branch: string
  readonly credentials: Github["appCredentials"]
}): Promise<Github["pullRequest"] | undefined> => {
  const head = encodeURIComponent(`${GITHUB.REPOSITORY.OWNER}:${branch}`)
  const response = await sendFound({ credentials, request: { path: `/pulls?head=${head}&state=all&per_page=1` } })
  const [pullRequest] = githubZodSchemas.pullRequests.parse(await response.json())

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
  readonly credentials: Github["appCredentials"]
  readonly title: string
}): Promise<Github["pullRequest"]> => {
  const response = await sendFound({
    credentials,
    request: {
      body: { base: GITHUB.MAIN_BRANCH, body, head: branch, title },
      method: HTTP.METHOD.POST,
      path: "/pulls",
    },
  })

  return githubZodSchemas.pullRequest.parse(await response.json())
}

export const checkRuns = async ({
  credentials,
  sha,
}: {
  readonly credentials: Github["appCredentials"]
  readonly sha: string
}): Promise<Github["checkRun"][]> => {
  const response = await sendFound({
    credentials,
    request: { path: `/commits/${sha}/check-runs?per_page=${GITHUB.CHECK.RUNS_PAGE_SIZE}` },
  })

  return githubZodSchemas.checkRuns.parse(await response.json()).check_runs
}
