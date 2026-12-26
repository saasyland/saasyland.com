import { describe, expect, it } from "vite-plus/test"

import { GITHUB_MAIN_BRANCH } from "~/src/integrations/github/github.constants"
import { openPullRequestOf, queuedPullRequestOf } from "~/src/integrations/github/github.refs"

const PULL_REQUEST = "221"
const COMMIT = "0b9a1b9865859643bedbbb41c3f26b3ff6a1eede"
const PULL_REQUEST_REF = `refs/pull/${PULL_REQUEST}/merge`
const MERGE_GROUP_REF = `refs/heads/gh-readonly-queue/${GITHUB_MAIN_BRANCH}/pr-${PULL_REQUEST}-${COMMIT}`
const OTHER_REFS = [
  `refs/heads/${GITHUB_MAIN_BRANCH}`,
  "refs/tags/v2026.11.16",
  `refs/pull/${PULL_REQUEST}/head`,
  `refs/heads/gh-readonly-queue/beta/pr-${PULL_REQUEST}-${COMMIT}`,
  "",
]

describe("openPullRequestOf", () => {
  it("reads the number of the pull request a workflow runs for", () => {
    expect(openPullRequestOf(PULL_REQUEST_REF)).toBe(PULL_REQUEST)
  })

  it.each([...OTHER_REFS, MERGE_GROUP_REF])("finds no pull request in %j", (ref) => {
    expect(openPullRequestOf(ref)).toBeUndefined()
  })
})

describe("queuedPullRequestOf", () => {
  it("reads the number of the pull request whose merge queue entry a workflow tests", () => {
    expect(queuedPullRequestOf(MERGE_GROUP_REF)).toBe(PULL_REQUEST)
  })

  it.each([...OTHER_REFS, PULL_REQUEST_REF])("finds no pull request in %j", (ref) => {
    expect(queuedPullRequestOf(ref)).toBeUndefined()
  })
})
