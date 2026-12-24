import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import {
  type DescribedPullRequest,
  checkPullRequestTemplate,
  verifyPullRequestTemplate,
} from "~/src/platform/ci/verify-pull-request-template"
import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { TEMPLATES_DOCS } from "~/src/platform/issue-templates"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/platform/testing/lib/scripted-executable"

import {
  ISSUE_LABEL,
  ISSUE_TEMPLATES,
  ISSUE_TYPE,
  PREVIEW_PENDING,
  PULL_REQUEST_SECTIONS,
  TEMPLATE_SECTION,
} from "~/src/modules/_core/constants/template-sections"

vi.mock(import("~/src/platform/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const REPOSITORY = "someone/copy-of-saasyland.com"
const OTHER_REPOSITORY = "someone/another"
const PULL_REQUEST = "1128"
const ISSUE = 1064
const PASSED = "This pull request and the issue it closes follow their templates."

const written = (titles: readonly string[]): string => titles.map((title) => `## ${title}\n\n${PREVIEW_PENDING}`).join("\n\n")

const epic = {
  body: written(ISSUE_TEMPLATES.EPIC.sections),
  issueType: null,
  labels: [ISSUE_LABEL.EPIC],
  number: ISSUE,
  parent: null,
  title: "Every flow tested end to end",
}

const described: DescribedPullRequest = {
  body: written(PULL_REQUEST_SECTIONS),
  isFork: false,
  issues: [epic],
  types: [],
}

const empty = (title: string): string => `Section "${title}" is empty: complete it, or write "Not applicable" and the reason.`

const report = (...problems: readonly string[]): string =>
  [
    "This pull request or its issue does not follow its template:",
    ...problems.map((problem) => `  - ${problem}`),
    `Saving the description runs this check again. After a change to the issue, run the check again by hand. See ${TEMPLATES_DOCS}`,
  ].join("\n")

describe("checkPullRequestTemplate", () => {
  it("passes a complete description, while CI has not written the preview yet", () => {
    expect(checkPullRequestTemplate(described)).toStrictEqual({ message: PASSED, passed: true })
  })

  it("says that it read no issue when the pull request closes none of this repository", () => {
    expect(checkPullRequestTemplate({ ...described, issues: [] })).toStrictEqual({
      message: "This pull request follows its template. It closes no issue of this repository, so no issue was read.",
      passed: true,
    })
  })

  it("fails a description with a missing section, and an issue with one, and names both", () => {
    const [, ...sections] = PULL_REQUEST_SECTIONS
    const [, ...issueSections] = ISSUE_TEMPLATES.EPIC.sections
    const issues = [{ ...epic, body: written(issueSections) }]

    expect(checkPullRequestTemplate({ ...described, body: written(sections), issues })).toStrictEqual({
      message: report(
        `Section "${TEMPLATE_SECTION.SUMMARY}" is missing: add the heading "## ${TEMPLATE_SECTION.SUMMARY}" and complete it.`,
        `Issue #${ISSUE}: Section "${TEMPLATE_SECTION.OBJECTIVE}" is missing: add the heading "## ${TEMPLATE_SECTION.OBJECTIVE}" and complete it.`,
      ),
      passed: false,
    })
  })

  it("asks a pull request from a fork for the reason that it has no preview", () => {
    expect(checkPullRequestTemplate({ ...described, isFork: true })).toStrictEqual({
      message: report(
        'Section "Preview" waits for a link, and a pull request from a fork gets no preview: write "Not applicable: this pull request comes from a fork." instead.',
      ),
      passed: false,
    })
  })
})

const runCheck = async (body: string): Promise<string[][]> => {
  const node = { ...epic, labels: { nodes: epic.labels.map((name) => ({ name })) } }
  const pullRequest = {
    body,
    closingIssuesReferences: {
      nodes: [
        { ...node, repository: { nameWithOwner: REPOSITORY } },
        { ...node, body: "", repository: { nameWithOwner: OTHER_REPOSITORY } },
      ],
    },
    isCrossRepository: false,
  }
  const issueTypes = { nodes: [{ name: ISSUE_TYPE.TASK }] }
  const gh = createScriptedExecutable({
    answers: [{ args: ["api", "graphql"], stdout: JSON.stringify({ data: { repository: { issueTypes, pullRequest } } }) }],
    name: SYSTEM_EXECUTABLE.GH,
  })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)
  vi.stubEnv("GITHUB_REPOSITORY", REPOSITORY)
  vi.stubEnv("PULL_REQUEST", PULL_REQUEST)
  await verifyPullRequestTemplate()

  return gh.calls()
}

describe("verifyPullRequestTemplate", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("reads the pull request of the repository it runs in, and only the issues of that repository", async () => {
    const output = captureProgramOutput()
    const [query] = await runCheck(described.body)

    expect(query).toStrictEqual(expect.arrayContaining(["owner=someone", "name=copy-of-saasyland.com", `number=${PULL_REQUEST}`]))
    expect(output.stdout()).toBe(`${PASSED}\n`)
    expect(output.exitCode()).toBeUndefined()
  })

  it("fails the run when a section is empty", async () => {
    const output = captureProgramOutput()

    await runCheck(described.body.replace(PREVIEW_PENDING, "<!-- Say what changes. -->"))

    expect(output.stdout()).toBe(`${report(empty(TEMPLATE_SECTION.SUMMARY))}\n`)
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)
  })

  it("refuses to run without a repository and the number of a pull request", async () => {
    vi.stubEnv("GITHUB_REPOSITORY", "")
    vi.stubEnv("PULL_REQUEST", "0")

    await expect(verifyPullRequestTemplate()).rejects.toThrow(zod.ZodError)
  })
})
