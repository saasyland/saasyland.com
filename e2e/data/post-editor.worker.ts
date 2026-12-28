import { gitHubFilesAt, gitHubPullRequests } from "~/src/lib/testing/mocks/github"

import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"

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
] as const satisfies readonly E2e["workerEntry"][]
