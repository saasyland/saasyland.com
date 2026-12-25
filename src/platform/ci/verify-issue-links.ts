import process from "node:process"
import * as zod from "zod"

import { githubApi } from "~/src/platform/commit-checks"
import { subjectOf } from "~/src/platform/commit-message"
import {
  FAILURE_EXIT_CODE,
  SUCCESS_EXIT_CODE,
  SYSTEM_EXECUTABLE,
  runCommand,
  runProgramAsync,
  systemExecutable,
} from "~/src/platform/executables"
import {
  BRANCH_FORMAT,
  ISSUE_LINKS_DOCS,
  type IssueReference,
  footerReferences,
  namedBranch,
  referenceText,
  titleReference,
} from "~/src/platform/issue-links"
import { openPullRequestOf, queuedPullRequestOf } from "~/src/platform/workflow-ref"

import { GITHUB_REPOSITORY } from "~/src/integrations/github/github.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { decodeJson } from "~/src/lib/decode-json"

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

const environmentSchema = zod.object({
  GITHUB_REF: zod
    .string()
    .transform((ref) => openPullRequestOf(ref) ?? queuedPullRequestOf(ref))
    .pipe(zod.string()),
})
const closingIssueSchema = zod.object({ number: zod.number(), repository: zod.object({ name: zod.string() }), state: zod.string() })
const commitSchema = zod.object({ commit: zod.object({ message: zod.string(), oid: zod.string() }) })
const pullRequestSchema = zod.object({
  closingIssuesReferences: zod.object({ nodes: zod.array(closingIssueSchema) }),
  commits: zod.object({ nodes: zod.array(commitSchema), totalCount: zod.number() }),
  headRefName: zod.string(),
  title: zod.string(),
})
const answerSchema = zod.object({ data: zod.object({ repository: zod.object({ pullRequest: pullRequestSchema }) }) })
const isPullRequestSchema = zod.stringbool()
const noIssueSchema = zod.object({ status: zod.coerce.number().pipe(zod.literal([HTTP_STATUS.NOT_FOUND, HTTP_STATUS.GONE])) })

export const REFERENCE_KIND = { ISSUE: "issue", PULL_REQUEST: "pull-request", UNREADABLE: "unreadable" } as const

export type ReferenceKind = (typeof REFERENCE_KIND)[keyof typeof REFERENCE_KIND]

export interface ResolvedReference {
  readonly kind: ReferenceKind
  readonly reference: IssueReference
}

export interface LinkedCommit {
  readonly footers: readonly ResolvedReference[]
  readonly oid: string
  readonly title: string
}

export interface LinkedPullRequest {
  readonly branch: string
  readonly closingIssues: readonly IssueReference[]
  readonly commits: readonly LinkedCommit[]
  readonly title: string
  readonly totalCommits: number
}

export interface IssueLinksResult {
  readonly message: string
  readonly passed: boolean
}

const textOf = (footers: readonly ResolvedReference[]): string => footers.map(({ reference }) => referenceText(reference)).join(", ")

const footerProblems = ({ footers, name }: { readonly footers: readonly ResolvedReference[]; readonly name: string }): string[] => {
  const problems: string[] = []
  const pullRequests = footers.filter(({ kind }) => kind === REFERENCE_KIND.PULL_REQUEST)
  const missing = footers.filter(
    ({ kind, reference }) => kind === REFERENCE_KIND.UNREADABLE && reference.repository === GITHUB_REPOSITORY.NAME,
  )

  if (pullRequests.length > 0) {
    problems.push(`${name} names ${textOf(pullRequests)} in a Refs footer, a pull request: name the issue it works on instead.`)
  }

  if (missing.length > 0) {
    problems.push(`${name} names ${textOf(missing)} in a Refs footer, which is no issue of this repository.`)
  }

  if (problems.length === 0 && !footers.some(({ kind }) => kind === REFERENCE_KIND.ISSUE)) {
    problems.push(
      `${name} names only ${textOf(footers)}, in repositories this check cannot read: add a Refs footer for an issue of this repository too.`,
    )
  }

  return problems
}

const commitProblems = ({ footers, oid, title }: LinkedCommit): string[] => {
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

  if (footers.length > 0) {
    problems.push(...footerProblems({ footers, name }))
  }

  return problems
}

const issueOf = ({ branch, closingIssues, title }: LinkedPullRequest): IssueReference | undefined => {
  const named = namedBranch(branch)
  const titled = titleReference(title)
  const [firstIssue] = closingIssues

  return (
    closingIssues.find(({ issue }) => issue === named?.issue) ??
    closingIssues.find((closed) => referenceText(closed) === referenceText(titled)) ??
    firstIssue ??
    (named && { issue: named.issue, repository: GITHUB_REPOSITORY.NAME }) ??
    titled
  )
}

const descriptionProblems = (pullRequest: LinkedPullRequest): string[] => {
  const { branch, closingIssues, title } = pullRequest
  const named = namedBranch(branch)
  const titled = titleReference(title)
  const text = referenceText(issueOf(pullRequest))
  const problems: string[] = []

  if (closingIssues.length === 0) {
    problems.push(`The description closes no open issue: add a line Closes ${text} for the issue it finishes.`)
  }

  if (!named) {
    problems.push(
      `The branch ${branch} is not named ${BRANCH_FORMAT}, such as fix/1113-sonarqube-link: rename it and open the pull request again, because GitHub closes one whose branch is renamed.`,
    )
  }

  if (named && closingIssues.length > 0 && !closingIssues.some(({ issue }) => issue === named.issue)) {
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

export const checkIssueLinks = (pullRequest: LinkedPullRequest): IssueLinksResult => {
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

  if (problems.length > 0) {
    const listed = problems.map((problem) => `  - ${problem}`).join("\n")

    return { message: `This pull request is not linked to its issue:\n${listed}\nSee ${ISSUE_LINKS_DOCS}`, passed: false }
  }

  return { message: "This pull request, its branch and each of its commits name the issue that it closes.", passed: true }
}

const kindOf = ({ issue, repository }: IssueReference): ReferenceKind => {
  const { status, stdout } = runCommand({
    args: ["api", `repos/${GITHUB_REPOSITORY.OWNER}/${repository}/issues/${issue}`, "--jq", 'has("pull_request")'],
    capture: true,
    command: systemExecutable({ name: SYSTEM_EXECUTABLE.GH }),
  })

  if (status !== SUCCESS_EXIT_CODE) {
    const [answer] = decodeJson(stdout)

    if (noIssueSchema.safeParse(answer).success) {
      return REFERENCE_KIND.UNREADABLE
    }

    throw new Error(`GitHub did not say whether ${referenceText({ issue, repository })} is an issue. Run this check again.`)
  }

  if (isPullRequestSchema.parse(stdout.trim())) {
    return REFERENCE_KIND.PULL_REQUEST
  }

  return REFERENCE_KIND.ISSUE
}

const readPullRequest = async (number: string): Promise<LinkedPullRequest> => {
  const answer = await githubApi([
    "graphql",
    "-f",
    `query=${PULL_REQUEST_QUERY}`,
    "-f",
    `owner=${GITHUB_REPOSITORY.OWNER}`,
    "-f",
    `name=${GITHUB_REPOSITORY.NAME}`,
    "-F",
    `number=${number}`,
  ])
  const { closingIssuesReferences, commits, headRefName, title } = answerSchema.parse(answer).data.repository.pullRequest

  return {
    branch: headRefName,
    closingIssues: closingIssuesReferences.nodes
      .filter(({ state }) => state === OPEN)
      .map((closed) => ({ issue: closed.number, repository: closed.repository.name })),
    commits: commits.nodes.map(({ commit: { message, oid } }) => ({
      footers: footerReferences(message).map((reference) => ({ kind: kindOf(reference), reference })),
      oid,
      title: subjectOf(message),
    })),
    title,
    totalCommits: commits.totalCount,
  }
}

export const verifyIssueLinks = async (): Promise<void> => {
  const environment = environmentSchema.parse(process.env)
  const { message, passed } = checkIssueLinks(await readPullRequest(environment.GITHUB_REF))

  console.log(message)

  if (passed) {
    return
  }

  process.exitCode = FAILURE_EXIT_CODE
}

await runProgramAsync({ main: verifyIssueLinks, meta: import.meta })
