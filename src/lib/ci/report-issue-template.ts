import process from "node:process"

import { HTTP } from "~/src/modules/_core/constants/http"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { TEMPLATE_SECTIONS } from "~/src/modules/_core/constants/template-sections"
import type { Ci } from "~/src/modules/_core/types/ci"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { queryRepository } from "~/src/lib/ci/github-api"
import { issueProblems, issueTemplateOf } from "~/src/lib/ci/issue-templates"
import { runOrThrow, runProgramAsync, systemExecutable } from "~/src/lib/programs/executables"

const ISSUE_QUERY = `query ($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      ...templateIssue
      comments(first: 100) { nodes { body databaseId viewerDidAuthor } }
    }
    issueTypes(first: 100) { nodes { name } }
    triageLabel: label(name: "${TEMPLATE_SECTIONS.ISSUE_LABEL.NEEDS_TRIAGE}") { name }
  }
}
${TEMPLATE_SECTIONS.ISSUE_FRAGMENT}`

interface Report {
  readonly issue: Ci["reportedIssue"]
  readonly repository: string
}

export const missingLabels = ({
  action,
  canFormAskForTriage,
  issue,
}: {
  readonly action: string
  readonly canFormAskForTriage: boolean
  readonly issue: Ci["reportedIssue"]
}): string[] => {
  const template = issueTemplateOf(issue)

  if (template) {
    const asksForTriage = action === TEMPLATE_SECTIONS.OPENED_ACTION && !canFormAskForTriage
    const present = new Set(issue.labels)

    return [template.label, ...template.otherLabels]
      .filter((label) => !present.has(label))
      .filter((label) => label !== TEMPLATE_SECTIONS.ISSUE_LABEL.NEEDS_TRIAGE || asksForTriage)
  }

  return []
}

export const issueComment = ({ issue, problems }: { readonly issue: number; readonly problems: readonly string[] }): string =>
  [
    TEMPLATE_SECTIONS.COMMENT_MARKER,
    "This issue does not follow its template yet:",
    problems.map((problem) => `- ${problem}`).join("\n"),
    `Saving the description checks the issue again, and this comment and the label \`${TEMPLATE_SECTIONS.ISSUE_LABEL.INCOMPLETE}\` disappear once it is complete. A change of the parent alone starts no check: run \`gh workflow run issue-template.yml -f issue=${issue}\` after it.`,
    `[How to complete each section](${TEMPLATE_SECTIONS.DOCS_URL})`,
  ].join("\n\n")

const gh = async (args: readonly string[]): Promise<void> => {
  await runOrThrow({ args, program: systemExecutable({ name: PROGRAMS.SYSTEM.GH }) })
}

const commentOf = ({ comments }: Ci["reportedIssue"]): Ci["reportedIssue"]["comments"]["nodes"][number] | undefined =>
  comments.nodes.find(({ body, viewerDidAuthor }) => viewerDidAuthor && body.startsWith(TEMPLATE_SECTIONS.COMMENT_MARKER))

const addLabels = async ({ issue, labels, repository }: Report & { readonly labels: readonly string[] }): Promise<void> => {
  if (labels.length === 0) {
    return
  }

  const fields = labels.flatMap((label) => ["--raw-field", `labels[]=${label}`])

  await gh(["api", "--method", HTTP.METHOD.POST, `repos/${repository}/issues/${issue.number}/labels`, ...fields, "--silent"])
}

const clearReport = async ({ issue, repository }: Report): Promise<void> => {
  const comment = commentOf(issue)

  if (issue.labels.includes(TEMPLATE_SECTIONS.ISSUE_LABEL.INCOMPLETE)) {
    await gh(["issue", "edit", String(issue.number), "--repo", repository, "--remove-label", TEMPLATE_SECTIONS.ISSUE_LABEL.INCOMPLETE])
  }

  if (comment) {
    await gh(["api", "--method", HTTP.METHOD.DELETE, `repos/${repository}/issues/comments/${comment.databaseId}`, "--silent"])
  }
}

const writeReport = async ({ body, issue, repository }: Report & { readonly body: string }): Promise<void> => {
  const comment = commentOf(issue)

  if (comment?.body === body) {
    return
  }

  if (comment) {
    await gh([
      "api",
      "--method",
      HTTP.METHOD.PATCH,
      `repos/${repository}/issues/comments/${comment.databaseId}`,
      "--raw-field",
      `body=${body}`,
      "--silent",
    ])

    return
  }

  await gh(["issue", "comment", String(issue.number), "--repo", repository, "--body", body])
}

export const reportIssueTemplate = async (): Promise<void> => {
  const { ACTION, GITHUB_REPOSITORY, ISSUE } = ciZodSchemas.reportIssueTemplateEnvironment.parse(process.env)
  const { data } = await queryRepository({
    number: ISSUE,
    query: ISSUE_QUERY,
    repository: GITHUB_REPOSITORY,
    schema: ciZodSchemas.reportIssueTemplateResponse,
  })
  const { issue, issueTypes, triageLabel } = data.repository
  const missing = missingLabels({ action: ACTION, canFormAskForTriage: Boolean(triageLabel), issue })
  const problems = issueProblems({ issue: { ...issue, labels: [...issue.labels, ...missing] }, types: issueTypes })
  const report: Report = { issue, repository: GITHUB_REPOSITORY }

  if (problems.length === 0) {
    await addLabels({ ...report, labels: missing })
    await clearReport(report)
    console.log(`Issue #${ISSUE} is complete, or no template applies to it.`)

    return
  }

  const body = issueComment({ issue: issue.number, problems })
  const incomplete = [TEMPLATE_SECTIONS.ISSUE_LABEL.INCOMPLETE].filter((label) => !issue.labels.includes(label))

  await addLabels({ ...report, labels: [...missing, ...incomplete] })
  await writeReport({ ...report, body })
  console.log(body)
}

await runProgramAsync({ main: reportIssueTemplate, meta: import.meta })
