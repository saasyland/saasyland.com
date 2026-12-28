import process from "node:process"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { CI } from "~/src/modules/_core/constants/ci"
import { GIT_HOOKS } from "~/src/modules/_core/constants/git-hooks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Ci } from "~/src/modules/_core/types/ci"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { queryRepository } from "~/src/lib/ci/github-api"
import { decodeJson } from "~/src/lib/encoding/decode-json"
import { subjectOf } from "~/src/lib/git-hooks/commit-rules"
import { footerReferences, namedBranch, referenceText, titleReference } from "~/src/lib/git-hooks/issue-links"
import { runCommand, runProgramAsync, systemExecutable } from "~/src/lib/programs/executables"

const SHORT_COMMIT_LENGTH = 7
const OPEN = "OPEN"

const PULL_REQUEST_QUERY = `query ($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {
      closingIssuesReferences(first: 100) { nodes { number repository { name } state } }
      commits(first: 100) { nodes { commit { message oid } } totalCount }
      headRefName
      title
    }
  }
}`

const textOf = (footers: readonly Ci["resolvedReference"][]): string => footers.map(({ reference }) => referenceText(reference)).join(", ")

const footerProblems = ({ footers, name }: { readonly footers: readonly Ci["resolvedReference"][]; readonly name: string }): string[] => {
  const problems: string[] = []
  const pullRequests = footers.filter(({ kind }) => kind === CI.REFERENCE_KIND.PULL_REQUEST)
  const [pullRequest] = pullRequests
  const missing = footers.filter(
    ({ kind, reference }) => kind === CI.REFERENCE_KIND.UNREADABLE && reference.repository === GITHUB.REPOSITORY.NAME,
  )
  const [missingIssue] = missing

  if (pullRequest) {
    problems.push(`${name} names ${textOf(pullRequests)} in a Refs footer, a pull request: name the issue it works on instead.`)
  }

  if (missingIssue) {
    problems.push(`${name} names ${textOf(missing)} in a Refs footer, which is no issue of this repository.`)
  }

  if (problems.length === 0 && !footers.some(({ kind }) => kind === CI.REFERENCE_KIND.ISSUE)) {
    problems.push(
      `${name} names only ${textOf(footers)}, in repositories this check cannot read: add a Refs footer for an issue of this repository too.`,
    )
  }

  return problems
}

const commitProblems = ({ footers, oid, title }: Ci["linkedCommit"]): string[] => {
  const name = `Commit ${oid.slice(0, SHORT_COMMIT_LENGTH)} "${title}"`
  const [firstFooter] = footers
  const titled = titleReference(title)
  const text = referenceText(titled ?? firstFooter?.reference)
  const problems: string[] = []

  if (!titled) {
    problems.push(`${name} does not end its title with the number of its issue, (${text}).`)
  }

  if (!footers.some(({ reference }) => referenceText(reference) === text)) {
    problems.push(`${name} has no footer line Refs ${text}, after a blank line, for the issue of its title.`)
  }

  if (firstFooter) {
    problems.push(...footerProblems({ footers, name }))
  }

  return problems
}

const issueOf = ({ branch, closingIssues, title }: Ci["linkedPullRequest"]): Ci["issueReference"] | undefined => {
  const named = namedBranch(branch)
  const titled = titleReference(title)
  const [firstIssue] = closingIssues

  return (
    closingIssues.find(({ issue }) => issue === named?.issue) ??
    closingIssues.find((closed) => referenceText(closed) === referenceText(titled)) ??
    firstIssue ??
    (named && { issue: named.issue, repository: GITHUB.REPOSITORY.NAME }) ??
    titled
  )
}

const descriptionProblems = (pullRequest: Ci["linkedPullRequest"]): string[] => {
  const { branch, closingIssues, title } = pullRequest
  const [firstIssue] = closingIssues
  const named = namedBranch(branch)
  const titled = titleReference(title)
  const text = referenceText(issueOf(pullRequest))
  const problems: string[] = []

  if (closingIssues.length === 0) {
    problems.push(`The description closes no open issue: add a line Closes ${text} for the issue it finishes.`)
  }

  if (!named) {
    problems.push(
      `The branch ${branch} is not named ${GIT_HOOKS.BRANCH_FORMAT}, such as fix/1113-sonarqube-link: rename it and open the pull request again, because GitHub closes one whose branch is renamed.`,
    )
  }

  if (named && firstIssue && !closingIssues.some(({ issue }) => issue === named.issue)) {
    problems.push(`The branch ${branch} carries the number of #${named.issue}, which is no open issue that the description closes.`)
  }

  if (!titled) {
    problems.push(`The title "${title}" does not end with the number of its issue, (${text}).`)
  }

  if (titled && referenceText(titled) !== text) {
    problems.push(`The title ends with (${referenceText(titled)}) instead of the issue of this pull request, (${text}).`)
  }

  return problems
}

export const checkIssueLinks = (pullRequest: Ci["linkedPullRequest"]) => {
  const { commits, totalCommits } = pullRequest
  const unlinkedCommits = commits.flatMap((commit) => commitProblems(commit))
  const problems = [...descriptionProblems(pullRequest), ...unlinkedCommits]
  const issue = issueOf(pullRequest)
  const footers = commits.flatMap((commit) => commit.footers.map(({ reference }) => referenceText(reference)))

  if (issue && unlinkedCommits.length === 0 && !footers.includes(referenceText(issue))) {
    problems.push(`No commit has the footer line Refs ${referenceText(issue)}, for the issue of this pull request.`)
  }

  if (totalCommits > commits.length) {
    problems.push(`It has ${totalCommits} commits, and this check reads ${commits.length}: squash the branch into one commit.`)
  }

  const [firstProblem] = problems

  if (firstProblem) {
    const listed = problems.map((problem) => `  - ${problem}`).join("\n")

    return { message: `This pull request is not linked to its issue:\n${listed}\nSee ${GIT_HOOKS.ISSUE_LINKS_DOCS}`, passed: false }
  }

  return { message: "This pull request, its branch and each of its commits name the issue that it closes.", passed: true }
}

const kindOf = ({ issue, repository }: Ci["issueReference"]): Ci["referenceKind"] => {
  const { status, stdout } = runCommand({
    args: ["api", `repos/${GITHUB.REPOSITORY.OWNER}/${repository}/issues/${issue}`, "--jq", 'has("pull_request")'],
    capture: true,
    command: systemExecutable({ name: PROGRAMS.SYSTEM.GH }),
  })

  if (status === PROGRAMS.EXIT_CODE.SUCCESS) {
    return ciZodSchemas.isPullRequest.parse(stdout.trim()) ? CI.REFERENCE_KIND.PULL_REQUEST : CI.REFERENCE_KIND.ISSUE
  }

  const [answer] = decodeJson(stdout)
  if (ciZodSchemas.noIssue.safeParse(answer).success) {
    return CI.REFERENCE_KIND.UNREADABLE
  }

  throw new Error(`GitHub did not say whether ${referenceText({ issue, repository })} is an issue. Run this check again.`)
}

const readPullRequest = async (number: string): Promise<Ci["linkedPullRequest"]> => {
  const answer = await queryRepository({
    number,
    query: PULL_REQUEST_QUERY,
    repository: `${GITHUB.REPOSITORY.OWNER}/${GITHUB.REPOSITORY.NAME}`,
  })
  const { closingIssuesReferences, commits, headRefName, title } =
    ciZodSchemas.verifyIssueLinksResponse.parse(answer).data.repository.pullRequest

  return {
    branch: headRefName,
    closingIssues: closingIssuesReferences.nodes
      .filter(({ state }) => state === OPEN)
      .map((closed) => ({ issue: closed.number, repository: closed.repository.name })),
    commits: commits.nodes.map(({ commit: { message, oid } }) => ({
      footers: footerReferences(message).map((reference) => ({ kind: kindOf(reference), reference })),
      oid,
      title: subjectOf(message) ?? "",
    })),
    title,
    totalCommits: commits.totalCount,
  }
}

export const verifyIssueLinks = async (): Promise<void> => {
  const environment = ciZodSchemas.verifyIssueLinksEnvironment.parse(process.env)
  const { message, passed } = checkIssueLinks(await readPullRequest(environment.GITHUB_REF))

  console.log(message)

  if (passed) {
    return
  }

  process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
}

await runProgramAsync({ main: verifyIssueLinks, meta: import.meta })
