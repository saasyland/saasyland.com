import { gitHubFilesAt, gitHubPullRequests } from "~/src/platform/testing/mocks/github"

import { TEST_WORKER_KIND, type TestWorkerEntry } from "~/e2e/data/worker"

export const POST_EDITOR_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/github/repository",

    respond: ({ url }) => {
      const branch = url.searchParams.get("branch") ?? ""
      const files = Object.fromEntries(gitHubFilesAt(branch) ?? [])
      const pullRequests = gitHubPullRequests().filter((pullRequest) => pullRequest.branch === branch)

      return Promise.resolve(Response.json({ files, pullRequests }))
    },
  },
] as const satisfies readonly TestWorkerEntry[]
