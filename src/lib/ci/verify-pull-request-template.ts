import process from "node:process"
import * as zod from "zod"

import { PREVIEW_PENDING, PULL_REQUEST_SECTIONS, TEMPLATE_SECTION } from "~/src/modules/_core/constants/template-sections"

import { issueNumberSchema, queryRepository, repositoryNameSchema } from "~/src/lib/ci/github-api"
import {
  TEMPLATES_DOCS,
  TEMPLATE_ISSUE_FRAGMENT,
  type TemplateIssue,
  issueProblems,
  issueTypesSchema,
  sectionProblems,
  templateIssueSchema,
} from "~/src/lib/ci/issue-templates"
import { FAILURE_EXIT_CODE, runProgramAsync } from "~/src/lib/programs/executables"

const PULL_REQUEST_QUERY = `query ($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    issueTypes(first: 100) { nodes { name } }
    pullRequest(number: $number) {
      body
      closingIssuesReferences(first: 100) { nodes { ...templateIssue repository { nameWithOwner } } }
      isCrossRepository
    }
  }
}
${TEMPLATE_ISSUE_FRAGMENT}`

const environmentSchema = zod.object({
  GITHUB_REPOSITORY: repositoryNameSchema,
  PULL_REQUEST: issueNumberSchema,
})
const closingIssueSchema = templateIssueSchema.extend({ repository: zod.object({ nameWithOwner: zod.string() }) })
const pullRequestSchema = zod.object({
  body: zod.string(),
  closingIssuesReferences: zod.object({ nodes: zod.array(closingIssueSchema) }),
  isCrossRepository: zod.boolean(),
})
const repositorySchema = zod.object({ issueTypes: issueTypesSchema, pullRequest: pullRequestSchema })
const responseSchema = zod.object({ data: zod.object({ repository: repositorySchema }) })

export interface DescribedPullRequest {
  readonly body: string
  readonly isFork: boolean
  readonly issues: readonly TemplateIssue[]
  readonly types: readonly string[]
}

export interface PullRequestTemplateResult {
  readonly message: string
  readonly passed: boolean
}

export const checkPullRequestTemplate = ({ body, isFork, issues, types }: DescribedPullRequest): PullRequestTemplateResult => {
  const problems = sectionProblems({ markdown: body, titles: PULL_REQUEST_SECTIONS })

  if (isFork && body.includes(PREVIEW_PENDING)) {
    problems.push(
      `Section "${TEMPLATE_SECTION.PREVIEW}" waits for a link, and a pull request from a fork gets no preview: write "Not applicable: this pull request comes from a fork." instead.`,
    )
  }

  for (const issue of issues) {
    problems.push(...issueProblems({ issue, types }).map((problem) => `Issue #${issue.number}: ${problem}`))
  }

  const listed = problems.map((problem) => `  - ${problem}`).join("\n")

  if (listed !== "") {
    return {
      message: `This pull request or its issue does not follow its template:\n${listed}\nSaving the description runs this check again. After a change to the issue, run the check again by hand. See ${TEMPLATES_DOCS}`,
      passed: false,
    }
  }

  if (issues.length === 0) {
    return { message: "This pull request follows its template. It closes no issue of this repository, so no issue was read.", passed: true }
  }

  return { message: "This pull request and the issue it closes follow their templates.", passed: true }
}

export const verifyPullRequestTemplate = async (): Promise<void> => {
  const { GITHUB_REPOSITORY, PULL_REQUEST } = environmentSchema.parse(process.env)
  const answer = await queryRepository({ number: PULL_REQUEST, query: PULL_REQUEST_QUERY, repository: GITHUB_REPOSITORY })
  const { issueTypes, pullRequest } = responseSchema.parse(answer).data.repository
  const { message, passed } = checkPullRequestTemplate({
    body: pullRequest.body,
    isFork: pullRequest.isCrossRepository,
    issues: pullRequest.closingIssuesReferences.nodes.filter(({ repository }) => repository.nameWithOwner === GITHUB_REPOSITORY),
    types: issueTypes,
  })

  console.log(message)

  if (passed) {
    return
  }

  process.exitCode = FAILURE_EXIT_CODE
}

await runProgramAsync({ main: verifyPullRequestTemplate, meta: import.meta })
