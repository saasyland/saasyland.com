import process from "node:process"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { TEMPLATE_SECTIONS } from "~/src/modules/_core/constants/template-sections"
import type { Ci } from "~/src/modules/_core/types/ci"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { queryRepository } from "~/src/lib/ci/github-api"
import { issueProblems, sectionProblems } from "~/src/lib/ci/issue-templates"
import { runProgramAsync } from "~/src/lib/programs/executables"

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
${TEMPLATE_SECTIONS.ISSUE_FRAGMENT}`

export const checkPullRequestTemplate = ({ body, isFork, issues, types }: Ci["describedPullRequest"]) => {
  const problems = sectionProblems({ markdown: body, titles: TEMPLATE_SECTIONS.PULL_REQUEST_SECTIONS })

  if (isFork && body.includes(TEMPLATE_SECTIONS.PREVIEW_PENDING)) {
    problems.push(
      `Section "${TEMPLATE_SECTIONS.SECTION.PREVIEW}" waits for a link, and a pull request from a fork gets no preview: write "Not applicable: this pull request comes from a fork." instead.`,
    )
  }

  for (const issue of issues) {
    problems.push(...issueProblems({ issue, types }).map((problem) => `Issue #${issue.number}: ${problem}`))
  }

  const [firstProblem] = problems

  if (firstProblem) {
    const listed = problems.map((problem) => `  - ${problem}`).join("\n")

    return {
      message: `This pull request or its issue does not follow its template:\n${listed}\nSaving the description runs this check again. After a change to the issue, run the check again by hand. See ${TEMPLATE_SECTIONS.DOCS_URL}`,
      passed: false,
    }
  }

  if (issues.length === 0) {
    return { message: "This pull request follows its template. It closes no issue of this repository, so no issue was read.", passed: true }
  }

  return { message: "This pull request and the issue it closes follow their templates.", passed: true }
}

export const verifyPullRequestTemplate = async (): Promise<void> => {
  const { GITHUB_REPOSITORY, PULL_REQUEST } = ciZodSchemas.verifyPullRequestTemplateEnvironment.parse(process.env)
  const { data } = await queryRepository({
    number: PULL_REQUEST,
    query: PULL_REQUEST_QUERY,
    repository: GITHUB_REPOSITORY,
    schema: ciZodSchemas.verifyPullRequestTemplateResponse,
  })
  const { issueTypes, pullRequest } = data.repository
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

  process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
}

await runProgramAsync({ main: verifyPullRequestTemplate, meta: import.meta })
