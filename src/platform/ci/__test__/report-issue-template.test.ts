import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import {
  ISSUE_COMMENT_MARKER,
  ISSUE_OPENED,
  type ReportedIssue,
  issueComment,
  missingLabels,
  reportIssueTemplate,
} from "~/src/platform/ci/report-issue-template"
import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/platform/testing/lib/scripted-executable"

import { HTTP_METHOD } from "~/src/modules/_core/constants/api"
import { ISSUE_LABEL, ISSUE_TEMPLATES, TEMPLATE_SECTION } from "~/src/modules/_core/constants/template-sections"

vi.mock(import("~/src/platform/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const REPOSITORY = "someone/copy-of-saasyland.com"
const ISSUE = 12
const EDITED = "edited"
const COMMENT_ID = 7001
const COMMENT_PATH = `repos/${REPOSITORY}/issues/comments/${COMMENT_ID}`
const COMPLETE = `Issue #${ISSUE} is complete, or no template applies to it.\n`
const PROBLEM = `Section "${TEMPLATE_SECTION.OBJECTIVE}" is empty: complete it, or write "Not applicable" and the reason.`
const REPORT = issueComment({ issue: ISSUE, problems: [PROBLEM] })

const added = (label: string): string[] => [
  "api",
  "--method",
  HTTP_METHOD.POST,
  `repos/${REPOSITORY}/issues/${ISSUE}/labels`,
  "--raw-field",
  `labels[]=${label}`,
  "--silent",
]

const written = (titles: readonly string[]): string => titles.map((title) => `### ${title}\n\nText.`).join("\n\n")

const epic: ReportedIssue = {
  body: written(ISSUE_TEMPLATES.EPIC.sections),
  comments: { nodes: [] },
  issueType: null,
  labels: [ISSUE_LABEL.EPIC],
  number: ISSUE,
  parent: null,
  title: "Every flow tested end to end",
}

const incomplete: ReportedIssue = { ...epic, body: epic.body.replace("Text.", "_No response_") }

const ownComment = (body: string): ReportedIssue["comments"] => ({
  nodes: [
    { body: REPORT, databaseId: COMMENT_ID + 1, viewerDidAuthor: false },
    { body, databaseId: COMMENT_ID, viewerDidAuthor: true },
  ],
})

const runReport = async ({ action = EDITED, issue }: { readonly action?: string; readonly issue: ReportedIssue }): Promise<string[][]> => {
  const repository = {
    issue: { ...issue, labels: { nodes: issue.labels.map((name) => ({ name })) } },
    issueTypes: null,
    triageLabel: null,
  }
  const gh = createScriptedExecutable({
    answers: [{ args: ["api", "graphql"], stdout: JSON.stringify({ data: { repository } }) }, { args: ["api"] }, { args: ["issue"] }],
    name: SYSTEM_EXECUTABLE.GH,
  })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)
  vi.stubEnv("ACTION", action)
  vi.stubEnv("GITHUB_REPOSITORY", REPOSITORY)
  vi.stubEnv("ISSUE", String(ISSUE))
  await reportIssueTemplate()

  const [query, ...writes] = gh.calls()

  expect(query).toStrictEqual(expect.arrayContaining(["owner=someone", "name=copy-of-saasyland.com", `number=${ISSUE}`]))

  return writes
}

describe("missingLabels", () => {
  const visitor = { ...epic, body: written(ISSUE_TEMPLATES.BUG.sections), labels: [] }

  it("adds needs-triage only to a new issue of a repository that lacks the label, where the form could not set it", () => {
    const labels = [ISSUE_LABEL.BUG, ISSUE_LABEL.NEEDS_TRIAGE]

    expect(missingLabels({ action: ISSUE_OPENED, canFormAskForTriage: false, issue: visitor })).toStrictEqual(labels)
    expect(missingLabels({ action: EDITED, canFormAskForTriage: false, issue: visitor })).toStrictEqual([ISSUE_LABEL.BUG])
    expect(missingLabels({ action: ISSUE_OPENED, canFormAskForTriage: true, issue: visitor })).toStrictEqual([ISSUE_LABEL.BUG])
  })

  it("adds nothing to an issue that has its labels or follows no template", () => {
    const unknown = { ...visitor, body: "" }

    expect(missingLabels({ action: ISSUE_OPENED, canFormAskForTriage: true, issue: epic })).toStrictEqual([])
    expect(missingLabels({ action: ISSUE_OPENED, canFormAskForTriage: false, issue: unknown })).toStrictEqual([])
  })
})

describe("reportIssueTemplate", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("writes nothing on a complete issue", async () => {
    const output = captureProgramOutput()

    await expect(runReport({ issue: epic })).resolves.toStrictEqual([])
    expect(output.stdout()).toBe(COMPLETE)
  })

  it("adds the label and a comment that names what is missing", async () => {
    const output = captureProgramOutput()

    await expect(runReport({ issue: incomplete })).resolves.toStrictEqual([
      added(ISSUE_LABEL.INCOMPLETE),
      ["issue", "comment", String(ISSUE), "--repo", REPOSITORY, "--body", REPORT],
    ])
    expect(REPORT.startsWith(ISSUE_COMMENT_MARKER)).toBe(true)
    expect(REPORT).toContain(`- ${PROBLEM}`)
    expect(output.stdout()).toBe(`${REPORT}\n`)
  })

  it("updates its own comment when something else is missing, and leaves one that is still right", async () => {
    captureProgramOutput()

    const labels = [ISSUE_LABEL.EPIC, ISSUE_LABEL.INCOMPLETE]
    const outdated = { ...incomplete, comments: ownComment(`${ISSUE_COMMENT_MARKER}\n\nOld.`), labels }

    await expect(runReport({ issue: outdated })).resolves.toStrictEqual([
      ["api", "--method", HTTP_METHOD.PATCH, COMMENT_PATH, "--raw-field", `body=${REPORT}`, "--silent"],
    ])
    await expect(runReport({ issue: { ...outdated, comments: ownComment(REPORT) } })).resolves.toStrictEqual([])
  })

  it("removes the label and its own comment once the issue is complete", async () => {
    captureProgramOutput()

    const issue = { ...epic, comments: ownComment(REPORT), labels: [ISSUE_LABEL.EPIC, ISSUE_LABEL.INCOMPLETE] }

    await expect(runReport({ issue })).resolves.toStrictEqual([
      ["issue", "edit", String(ISSUE), "--repo", REPOSITORY, "--remove-label", ISSUE_LABEL.INCOMPLETE],
      ["api", "--method", HTTP_METHOD.DELETE, COMMENT_PATH, "--silent"],
    ])
  })

  it("adds the label of the template through the request that also creates a label that the repository lacks", async () => {
    captureProgramOutput()

    await expect(runReport({ action: ISSUE_OPENED, issue: { ...epic, labels: [] } })).resolves.toStrictEqual([added(ISSUE_LABEL.EPIC)])
  })

  it("refuses to run without the number of an issue", async () => {
    vi.stubEnv("ISSUE", "")

    await expect(reportIssueTemplate()).rejects.toThrow(zod.ZodError)
  })
})
