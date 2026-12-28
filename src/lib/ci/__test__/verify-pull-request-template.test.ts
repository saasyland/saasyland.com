import { describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { ISSUE_TEMPLATES } from "~/src/modules/_core/constants/issue-templates"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { TEMPLATE_SECTIONS } from "~/src/modules/_core/constants/template-sections"
import type { Ci } from "~/src/modules/_core/types/ci"

import { checkPullRequestTemplate, verifyPullRequestTemplate } from "~/src/lib/ci/verify-pull-request-template"
import { systemExecutable } from "~/src/lib/programs/executables"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const REPOSITORY = "someone/copy-of-saasyland.com"
const OTHER_REPOSITORY = "someone/another"
const PULL_REQUEST = "1128"
const ISSUE = 1064
const PASSED = "This pull request and the issue it closes follow their templates."

const written = (titles: readonly string[]): string =>
  titles.map((title) => `## ${title}\n\n${TEMPLATE_SECTIONS.PREVIEW_PENDING}`).join("\n\n")

const epic = {
  body: written(ISSUE_TEMPLATES.EPIC.sections),
  issueType: null,
  labels: [TEMPLATE_SECTIONS.ISSUE_LABEL.EPIC],
  number: ISSUE,
  parent: null,
  title: "Every flow tested end to end",
}

const described: Ci["describedPullRequest"] = {
  body: written(TEMPLATE_SECTIONS.PULL_REQUEST_SECTIONS),
  isFork: false,
  issues: [epic],
  types: [],
}

const empty = (title: string): string => `Section "${title}" is empty: complete it, or write "Not applicable" and the reason.`

const report = (...problems: readonly string[]): string =>
  [
    "This pull request or its issue does not follow its template:",
    ...problems.map((problem) => `  - ${problem}`),
    `Saving the description runs this check again. After a change to the issue, run the check again by hand. See ${TEMPLATE_SECTIONS.DOCS_URL}`,
  ].join("\n")

describe(checkPullRequestTemplate, () => {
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
    const [, ...sections] = TEMPLATE_SECTIONS.PULL_REQUEST_SECTIONS
    const [, ...issueSections] = ISSUE_TEMPLATES.EPIC.sections
    const issues = [{ ...epic, body: written(issueSections) }]

    expect(checkPullRequestTemplate({ ...described, body: written(sections), issues })).toStrictEqual({
      message: report(
        `Section "${TEMPLATE_SECTIONS.SECTION.SUMMARY}" is missing: add the heading "## ${TEMPLATE_SECTIONS.SECTION.SUMMARY}" and complete it.`,
        `Issue #${ISSUE}: Section "${TEMPLATE_SECTIONS.SECTION.OBJECTIVE}" is missing: add the heading "## ${TEMPLATE_SECTIONS.SECTION.OBJECTIVE}" and complete it.`,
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
  const issueTypes = { nodes: [{ name: TEMPLATE_SECTIONS.ISSUE_TYPE.TASK }] }
  const gh = createScriptedExecutable({
    answers: [{ args: ["api", "graphql"], stdout: JSON.stringify({ data: { repository: { issueTypes, pullRequest } } }) }],
    name: PROGRAMS.SYSTEM.GH,
  })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)
  vi.stubEnv("GITHUB_REPOSITORY", REPOSITORY)
  vi.stubEnv("PULL_REQUEST", PULL_REQUEST)
  await verifyPullRequestTemplate()

  return gh.calls()
}

describe(verifyPullRequestTemplate, () => {
  it("reads the pull request of the repository it runs in, and only the issues of that repository", async () => {
    const output = captureProgramOutput()
    const [query] = await runCheck(described.body)

    expect(query).toStrictEqual(expect.arrayContaining(["owner=someone", "name=copy-of-saasyland.com", `number=${PULL_REQUEST}`]))
    expect(output.stdout()).toBe(`${PASSED}\n`)
    expect(output.exitCode()).toBeUndefined()
  })

  it("fails the run when a section is empty", async () => {
    const output = captureProgramOutput()

    await runCheck(described.body.replace(TEMPLATE_SECTIONS.PREVIEW_PENDING, "<!-- Say what changes. -->"))

    expect(output.stdout()).toBe(`${report(empty(TEMPLATE_SECTIONS.SECTION.SUMMARY))}\n`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("refuses to run without a repository and the number of a pull request", async () => {
    vi.stubEnv("GITHUB_REPOSITORY", "")
    vi.stubEnv("PULL_REQUEST", "0")

    await expect(verifyPullRequestTemplate()).rejects.toThrow(zod.ZodError)
  })
})
