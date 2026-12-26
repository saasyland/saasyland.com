import process from "node:process"
import * as zod from "zod"

import { HTTP_METHOD } from "~/src/modules/_core/constants/api"
import { ISSUE_LABEL } from "~/src/modules/_core/constants/template-sections"

import { issueNumberSchema, queryRepository, repositoryNameSchema } from "~/src/lib/ci/github-api"
import {
  TEMPLATES_DOCS,
  TEMPLATE_ISSUE_FRAGMENT,
  issueProblems,
  issueTemplateOf,
  issueTypesSchema,
  templateIssueSchema,
} from "~/src/lib/ci/issue-templates"
import { SYSTEM_EXECUTABLE, runOrThrow, runProgramAsync, systemExecutable } from "~/src/lib/programs/executables"

import { APP_SLUG } from "~/src/presentation/branding"

export const ISSUE_COMMENT_MARKER = `<!-- ${APP_SLUG}:issue-template -->`
export const ISSUE_OPENED = "opened"

const ISSUE_QUERY = `query ($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    issue(number: $number) {
      ...templateIssue
      comments(first: 100) { nodes { body databaseId viewerDidAuthor } }
    }
    issueTypes(first: 100) { nodes { name } }
    triageLabel: label(name: "${ISSUE_LABEL.NEEDS_TRIAGE}") { name }
  }
}
${TEMPLATE_ISSUE_FRAGMENT}`

const environmentSchema = zod.object({
  ACTION: zod.string(),
  GITHUB_REPOSITORY: repositoryNameSchema,
  ISSUE: issueNumberSchema,
})
const commentSchema = zod.object({ body: zod.string(), databaseId: zod.int(), viewerDidAuthor: zod.boolean() })
const commentsSchema = zod.object({ nodes: zod.array(commentSchema) })
const issueSchema = templateIssueSchema.extend({ comments: commentsSchema })
const triageLabelSchema = zod.object({ name: zod.string() }).nullable()
const repositorySchema = zod.object({ issue: issueSchema, issueTypes: issueTypesSchema, triageLabel: triageLabelSchema })
const responseSchema = zod.object({ data: zod.object({ repository: repositorySchema }) })

export type ReportedIssue = zod.infer<typeof issueSchema>

interface Report {
  readonly issue: ReportedIssue
  readonly repository: string
}

export const missingLabels = ({
  action,
  canFormAskForTriage,
  issue,
}: {
  readonly action: string
  readonly canFormAskForTriage: boolean
  readonly issue: ReportedIssue
}): string[] => {
  const template = issueTemplateOf(issue)

  if (template) {
    const asksForTriage = action === ISSUE_OPENED && !canFormAskForTriage
    const present = new Set(issue.labels)

    return [template.label, ...template.otherLabels]
      .filter((label) => !present.has(label))
      .filter((label) => label !== ISSUE_LABEL.NEEDS_TRIAGE || asksForTriage)
  }

  return []
}

export const issueComment = ({ issue, problems }: { readonly issue: number; readonly problems: readonly string[] }): string =>
  [
    ISSUE_COMMENT_MARKER,
    "This issue does not follow its template yet:",
    problems.map((problem) => `- ${problem}`).join("\n"),
    `Saving the description checks the issue again, and this comment and the label \`${ISSUE_LABEL.INCOMPLETE}\` disappear once it is complete. A change of the parent alone starts no check: run \`gh workflow run issue-template.yml -f issue=${issue}\` after it.`,
    `[How to complete each section](${TEMPLATES_DOCS})`,
  ].join("\n\n")

const gh = async (args: readonly string[]): Promise<void> => {
  await runOrThrow({ args, program: systemExecutable({ name: SYSTEM_EXECUTABLE.GH }) })
}

const commentOf = ({ comments }: ReportedIssue): ReportedIssue["comments"]["nodes"][number] | undefined =>
  comments.nodes.find(({ body, viewerDidAuthor }) => viewerDidAuthor && body.startsWith(ISSUE_COMMENT_MARKER))

const addLabels = async ({ issue, labels, repository }: Report & { readonly labels: readonly string[] }): Promise<void> => {
  if (labels.length === 0) {
    return
  }

  const fields = labels.flatMap((label) => ["--raw-field", `labels[]=${label}`])

  await gh(["api", "--method", HTTP_METHOD.POST, `repos/${repository}/issues/${issue.number}/labels`, ...fields, "--silent"])
}

const clearReport = async ({ issue, repository }: Report): Promise<void> => {
  const comment = commentOf(issue)

  if (issue.labels.includes(ISSUE_LABEL.INCOMPLETE)) {
    await gh(["issue", "edit", String(issue.number), "--repo", repository, "--remove-label", ISSUE_LABEL.INCOMPLETE])
  }

  if (comment) {
    await gh(["api", "--method", HTTP_METHOD.DELETE, `repos/${repository}/issues/comments/${comment.databaseId}`, "--silent"])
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
      HTTP_METHOD.PATCH,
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
  const { ACTION, GITHUB_REPOSITORY, ISSUE } = environmentSchema.parse(process.env)
  const answer = await queryRepository({ number: ISSUE, query: ISSUE_QUERY, repository: GITHUB_REPOSITORY })
  const { issue, issueTypes, triageLabel } = responseSchema.parse(answer).data.repository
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
  const incomplete = [ISSUE_LABEL.INCOMPLETE].filter((label) => !issue.labels.includes(label))

  await addLabels({ ...report, labels: [...missing, ...incomplete] })
  await writeReport({ ...report, body })
  console.log(body)
}

await runProgramAsync({ main: reportIssueTemplate, meta: import.meta })
