import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import {
  type LinkedCommit,
  type LinkedPullRequest,
  REFERENCE_KIND,
  type ResolvedReference,
  checkIssueLinks,
  verifyIssueLinks,
} from "~/src/platform/ci/verify-issue-links"
import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"
import { type ScriptedAnswer, createScriptedExecutable } from "~/src/platform/testing/lib/scripted-executable"

import { GITHUB_REPOSITORY } from "~/src/integrations/github/github.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

vi.mock(import("~/src/platform/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const OTHER_REPOSITORY = "cli"
const PULL_REQUEST = "1044"
const ISSUE = 1043
const OTHER_ISSUE = 129
const MERGED_PULL_REQUEST = 1016
const MISSING_ISSUE = 99_999
const OID = "0123456789abcdef0123456789abcdef01234567"
const BRANCH = `ci/${ISSUE}-issue-links`
const UNLINKED_TITLE = "⚙️ ci(github): require the issue number in every branch name, commit title and pull request"
const TITLE = `${UNLINKED_TITLE} (#${ISSUE})`
const COMMIT = `Commit 0123456 "${TITLE}"`
const PASSED = "This pull request, its branch and each of its commits name the issue that it closes."
const PULL_REQUEST_REF = `refs/pull/${PULL_REQUEST}/merge`
const MERGE_GROUP_REF = `refs/heads/gh-readonly-queue/main/pr-${PULL_REQUEST}-${OID}`

const resolved = ({
  issue,
  kind,
  repository = GITHUB_REPOSITORY.NAME,
}: {
  readonly issue: number
  readonly kind: ResolvedReference["kind"]
  readonly repository?: string
}): ResolvedReference => ({ kind, reference: { issue, repository } })

const issue = resolved({ issue: ISSUE, kind: REFERENCE_KIND.ISSUE })
const unreadable = resolved({ issue: OTHER_ISSUE, kind: REFERENCE_KIND.UNREADABLE, repository: OTHER_REPOSITORY })

const commit: LinkedCommit = { footers: [issue], oid: OID, title: TITLE }

const linked: LinkedPullRequest = {
  branch: BRANCH,
  closingIssues: [issue.reference],
  commits: [commit],
  title: TITLE,
  totalCommits: 1,
}

const report = (...problems: readonly string[]): string =>
  [
    "This pull request is not linked to its issue:",
    ...problems.map((problem) => `  - ${problem}`),
    "See https://saasyland.com/docs/conventions/git-workflow#issue-links",
  ].join("\n")

const problemsOf = (change: Partial<LinkedPullRequest>): string => {
  const { message, passed } = checkIssueLinks({ ...linked, ...change })

  expect(passed).toBe(false)

  return message
}

describe("checkIssueLinks", () => {
  it("passes a pull request whose branch, title and commits name an issue that it closes", () => {
    const crossRepository = {
      footers: [unreadable, issue],
      oid: OID,
      title: `✨ feat: add a locale (${GITHUB_REPOSITORY.OWNER}/${OTHER_REPOSITORY}#${OTHER_ISSUE})`,
    }

    expect(checkIssueLinks({ ...linked, commits: [commit, crossRepository], totalCommits: 2 })).toStrictEqual({
      message: PASSED,
      passed: true,
    })
  })

  it("names the missing Closes line of a description that closes no open issue", () => {
    expect(problemsOf({ closingIssues: [] })).toBe(
      report(`The description closes no open issue: add a line Closes #${ISSUE} for the issue it finishes.`),
    )
  })

  it("names the format of a branch with another name", () => {
    const branchProblem =
      "The branch issue-links is not named <type>/<issue>-<short-name>, such as fix/1113-sonarqube-link: rename it and open the pull request again, because GitHub closes one whose branch is renamed."

    expect(problemsOf({ branch: "issue-links" })).toBe(report(branchProblem))
    expect(problemsOf({ branch: "issue-links", closingIssues: [] })).toBe(
      report(`The description closes no open issue: add a line Closes #${ISSUE} for the issue it finishes.`, branchProblem),
    )
    expect(problemsOf({ branch: "issue-links", closingIssues: [], title: UNLINKED_TITLE })).toBe(
      report(
        "The description closes no open issue: add a line Closes #<issue> for the issue it finishes.",
        branchProblem,
        `The title "${UNLINKED_TITLE}" does not end with the number of its issue, (#<issue>).`,
      ),
    )
  })

  it("names a branch that carries the number of an issue that the description does not close", () => {
    const branch = "ci/1000-issue-links"
    const closingIssues = [{ ...issue.reference, issue: OTHER_ISSUE }, issue.reference]

    expect(problemsOf({ branch, closingIssues })).toBe(
      report(`The branch ${branch} carries the number of #1000, which is no open issue that the description closes.`),
    )
  })

  it.each([
    ["another issue", "#1000"],
    ["an issue of another repository with the same number", `${GITHUB_REPOSITORY.OWNER}/${OTHER_REPOSITORY}#${ISSUE}`],
  ])("names a title that ends with %s", (_case, reference) => {
    expect(problemsOf({ title: `${UNLINKED_TITLE} (${reference})` })).toBe(
      report(`The title ends with (${reference}) instead of the issue of this pull request, (#${ISSUE}).`),
    )
  })

  it("names a title without the number of its issue, with the closed issue that its branch carries", () => {
    const closingIssues = [{ ...issue.reference, issue: OTHER_ISSUE }, issue.reference]

    expect(problemsOf({ closingIssues, title: UNLINKED_TITLE })).toBe(
      report(`The title "${UNLINKED_TITLE}" does not end with the number of its issue, (#${ISSUE}).`),
    )
  })

  it("names the footer that is missing when every commit is for another issue than the pull request", () => {
    const otherCommit = {
      footers: [resolved({ issue: OTHER_ISSUE, kind: REFERENCE_KIND.ISSUE })],
      oid: OID,
      title: `${UNLINKED_TITLE} (#${OTHER_ISSUE})`,
    }

    expect(problemsOf({ commits: [otherCommit] })).toBe(
      report(`No commit has the footer line Refs #${ISSUE}, for the issue of this pull request.`),
    )
  })

  it("names a commit whose title has no issue, and one without a footer for the issue of its title", () => {
    const unlinked = `Commit 0123456 "${UNLINKED_TITLE}"`
    const otherFooter = resolved({ issue: 1000, kind: REFERENCE_KIND.ISSUE })

    expect(problemsOf({ commits: [{ ...commit, title: UNLINKED_TITLE }] })).toBe(
      report(`${unlinked} does not end its title with the number of its issue, (#${ISSUE}).`),
    )
    expect(problemsOf({ commits: [{ ...commit, footers: [] }] })).toBe(
      report(`${COMMIT} has no footer line Refs #${ISSUE}, after a blank line, for the issue of its title.`),
    )
    expect(problemsOf({ commits: [{ ...commit, footers: [otherFooter] }] })).toBe(
      report(`${COMMIT} has no footer line Refs #${ISSUE}, after a blank line, for the issue of its title.`),
    )
    expect(problemsOf({ commits: [{ footers: [], oid: OID, title: UNLINKED_TITLE }] })).toBe(
      report(
        `${unlinked} does not end its title with the number of its issue, (#<issue>).`,
        `${unlinked} has no footer line Refs #<issue>, after a blank line, for the issue of its title.`,
      ),
    )
  })

  it("names a commit whose footer names a pull request, and one whose footer names no issue of this repository", () => {
    const footers = [
      issue,
      resolved({ issue: MERGED_PULL_REQUEST, kind: REFERENCE_KIND.PULL_REQUEST }),
      resolved({ issue: MISSING_ISSUE, kind: REFERENCE_KIND.UNREADABLE }),
    ]

    expect(problemsOf({ commits: [{ ...commit, footers }] })).toBe(
      report(
        `${COMMIT} names #${MERGED_PULL_REQUEST} in a Refs footer, a pull request: name the issue it works on instead.`,
        `${COMMIT} names #${MISSING_ISSUE} in a Refs footer, which is no issue of this repository.`,
      ),
    )
  })

  it("names a commit that references only issues of repositories this check cannot read", () => {
    const reference = `${GITHUB_REPOSITORY.OWNER}/${OTHER_REPOSITORY}#${OTHER_ISSUE}`
    const title = `✨ feat: add a locale (${reference})`

    expect(problemsOf({ commits: [{ footers: [unreadable], oid: OID, title }] })).toBe(
      report(
        `Commit 0123456 "${title}" names only ${reference}, in repositories this check cannot read: add a Refs footer for an issue of this repository too.`,
      ),
    )
  })

  it("refuses a branch with more commits than it reads", () => {
    expect(problemsOf({ totalCommits: 101 })).toBe(report("It has 101 commits, and this check reads 1: squash the branch into one commit."))
  })
})

const lookup = ({ number, repository }: { readonly number: number; readonly repository: string }): string[] => [
  "api",
  `repos/${GITHUB_REPOSITORY.OWNER}/${repository}/issues/${number}`,
  "--jq",
  'has("pull_request")',
]

const runCheck = async ({
  answers,
  message,
  ref = PULL_REQUEST_REF,
  state = "OPEN",
}: {
  readonly answers: readonly ScriptedAnswer[]
  readonly message: string
  readonly ref?: string
  readonly state?: string
}): Promise<string[][]> => {
  const pullRequest = {
    closingIssuesReferences: { nodes: [{ number: ISSUE, repository: { name: GITHUB_REPOSITORY.NAME }, state }] },
    commits: { nodes: [{ commit: { message, oid: OID } }], totalCount: 1 },
    headRefName: BRANCH,
    title: TITLE,
  }
  const gh = createScriptedExecutable({
    answers: [{ args: ["api", "graphql"], stdout: JSON.stringify({ data: { repository: { pullRequest } } }) }, ...answers],
    name: SYSTEM_EXECUTABLE.GH,
  })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)
  vi.stubEnv("GITHUB_REF", ref)
  await verifyIssueLinks()

  return gh.calls()
}

describe("verifyIssueLinks", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    ["of a pull request", PULL_REQUEST_REF],
    ["of its group in the merge queue", MERGE_GROUP_REF],
  ])("reads the pull request %s, looks up each Refs footer and passes linked work", async (_run, ref) => {
    const output = captureProgramOutput()
    const issueLookup = lookup({ number: ISSUE, repository: GITHUB_REPOSITORY.NAME })
    const otherLookup = lookup({ number: OTHER_ISSUE, repository: OTHER_REPOSITORY })

    const [query, ...lookups] = await runCheck({
      answers: [
        { args: issueLookup, stdout: "false\n" },
        { args: otherLookup, status: FAILURE_EXIT_CODE, stdout: `{"message":"Not Found","status":"${HTTP_STATUS.NOT_FOUND}"}` },
      ],
      message: `${TITLE}\n\nThe check runs on every pull request.\n\nRefs #${ISSUE}\nRefs ${GITHUB_REPOSITORY.OWNER}/${OTHER_REPOSITORY}#${OTHER_ISSUE}`,
      ref,
    })

    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: SYSTEM_EXECUTABLE.GH })
    expect(query).toStrictEqual(
      expect.arrayContaining([`owner=${GITHUB_REPOSITORY.OWNER}`, `name=${GITHUB_REPOSITORY.NAME}`, `number=${PULL_REQUEST}`]),
    )
    expect(lookups).toStrictEqual([issueLookup, otherLookup])
    expect(output.stdout()).toBe(`${PASSED}\n`)
    expect(output.exitCode()).toBeUndefined()
  })

  it("fails a pull request that closes only a closed issue and whose commit names a pull request", async () => {
    const output = captureProgramOutput()
    const pullRequestLookup = lookup({ number: ISSUE, repository: GITHUB_REPOSITORY.NAME })

    await runCheck({ answers: [{ args: pullRequestLookup, stdout: "true\n" }], message: `${TITLE}\n\nRefs #${ISSUE}`, state: "CLOSED" })

    expect(output.stdout()).toBe(
      `${report(
        `The description closes no open issue: add a line Closes #${ISSUE} for the issue it finishes.`,
        `${COMMIT} names #${ISSUE} in a Refs footer, a pull request: name the issue it works on instead.`,
      )}\n`,
    )
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
  })

  it.each([`{"message":"Server Error","status":"${HTTP_STATUS.SERVICE_UNAVAILABLE}"}`, "<html>Bad gateway</html>", ""])(
    "stops when GitHub answers a lookup with %j, which does not say that the issue is missing",
    async (stdout) => {
      const failed = { args: lookup({ number: ISSUE, repository: GITHUB_REPOSITORY.NAME }), status: FAILURE_EXIT_CODE, stdout }

      await expect(runCheck({ answers: [failed], message: `${TITLE}\n\nRefs #${ISSUE}` })).rejects.toThrow(
        `GitHub did not say whether #${ISSUE} is an issue. Run this check again.`,
      )
    },
  )

  it("refuses to run on a ref that belongs to no pull request", async () => {
    vi.stubEnv("GITHUB_REF", "refs/heads/main")

    await expect(verifyIssueLinks()).rejects.toThrow(zod.ZodError)
  })
})
