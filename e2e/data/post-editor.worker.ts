import { TEST_WORKER_KIND, type TestWorkerEntry } from "~/e2e/data/worker"

export const POST_EDITOR_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/github/repository",

    respond: async ({ url }) => {
      const github = await import("~/src/platform/testing/mocks/github")
      const branch = url.searchParams.get("branch") ?? ""

      return Response.json({
        files: Object.fromEntries(github.gitHubFilesAt(branch) ?? []),
        pullRequests: github.gitHubPullRequests().filter((pullRequest) => pullRequest.branch === branch),
      })
    },
  },
] as const satisfies readonly TestWorkerEntry[]
