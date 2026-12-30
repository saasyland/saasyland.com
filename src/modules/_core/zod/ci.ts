import * as zod from "zod"

import { GITHUB } from "~/src/integrations/github/github.constants"
import { openPullRequestOf, queuedPullRequestOf } from "~/src/integrations/github/github.refs"
import { INDEXNOW } from "~/src/integrations/indexnow/indexnow.constants"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { HTTP } from "~/src/modules/_core/constants/http"
import { SBOM } from "~/src/modules/_core/constants/sbom"

const actionChange = zod.object({ from: zod.string(), name: zod.string(), to: zod.string() })

const component = zod.object({ purl: zod.string().startsWith(SBOM.PACKAGE_URL_PREFIX), version: zod.string().min(1) })

const sbom = zod.object({ bomFormat: zod.literal(SBOM.FORMAT), components: zod.array(component) })

const submitIndexNowArguments = zod.tuple([zod.enum(INDEXNOW.COMMAND), zod.string().nonempty()])

const checkRun = zod.object({ conclusion: zod.string().nullable(), name: zod.string() })

const checkRuns = zod.object({ check_runs: zod.array(checkRun) })

const comment = zod.object({ body: zod.string(), databaseId: zod.int(), viewerDidAuthor: zod.boolean() })

const comments = zod.object({ nodes: zod.array(comment) })

const commitHash = zod.string().regex(/^[\da-f]{40,64}$/u)

const groupCommit = zod.object({
  parents: zod.tuple([zod.object({ sha: commitHash })]),
  tree: zod.object({ sha: commitHash }),
})

const isPullRequest = zod.stringbool()

const named = zod.object({ name: zod.string() })

const nodes = zod.object({ nodes: zod.array(named) })

const issueTemplatesLabels = nodes.transform((labels) => labels.nodes.map(({ name }) => name.toLowerCase()))

const parent = zod.object({
  body: zod.string(),
  issueType: named.nullable(),
  labels: issueTemplatesLabels,
  number: zod.int(),
  title: zod.string(),
})

const templateIssue = parent.extend({ parent: parent.nullable() })

const issue = templateIssue.extend({ comments })

const issueNumber = zod.string().regex(/^[1-9]\d*$/u)

const issueTypes = nodes.nullable().transform((types) => (types?.nodes ?? []).map(({ name }) => name))

const issues = zod.array(zod.object({ number: zod.int(), title: zod.string() }))

const pullRequestArguments = zod.tuple([zod.string().regex(/^[1-9]\d*$/u)])

const linkPrPreviewEnvironment = zod.object({ GITHUB_REPOSITORY: zod.string().min(1), PREVIEWS_CONFIGURED: zod.stringbool() })

const linkPrPreviewPullRequest = zod.object({ body: zod.string() })

const noIssue = zod.object({ status: zod.coerce.number().pipe(zod.literal([HTTP.STATUS.NOT_FOUND, HTTP.STATUS.GONE])) })

const outdated = zod.object({
  latest: zod.string(),
  name: zod.string(),
  package: zod.string(),
  spec: zod.string(),
  version: zod.string(),
})

const outputCommitTestedArguments = zod.tuple([commitHash])

const repositoryEnvironment = zod.object({ GITHUB_REPOSITORY: zod.string().min(1) })

const outputMergeGroupTestedArguments = zod.tuple([commitHash, zod.string()])

const outputMergeGroupTestedCommit = groupCommit.pick({ tree: true })

const pages = zod.record(zod.string(), zod.string())

const publishReleaseArguments = zod.tuple([zod.string().min(1), zod.string().regex(GITHUB.RELEASE_TAG)])

const queueBranch = zod.object({ pullRequest: zod.string() })

const behindBy = zod.int()

const reference = zod.object({ object: zod.object({ sha: commitHash }) })

const repositoryName = zod.string().regex(/^[\w.-]+\/[\w.-]+$/u)

const reportIssueTemplateEnvironment = zod.object({
  ACTION: zod.string(),
  GITHUB_REPOSITORY: repositoryName,
  ISSUE: issueNumber,
})

const triageLabel = zod.object({ name: zod.string() }).nullable()

const reportIssueTemplateRepository = zod.object({ issue, issueTypes, triageLabel })

const reportIssueTemplateResponse = zod.object({ data: zod.object({ repository: reportIssueTemplateRepository }) })

const reportUpdatesArguments = zod.tuple([zod.enum(DEPENDENCIES.UPDATES.REPORT_MODE), zod.string().min(1)])

const requiredCheck = zod.object({ context: zod.string() })

const statusChecksRule = zod.object({
  parameters: zod.object({ required_status_checks: zod.array(requiredCheck) }),
  type: zod.literal(GITHUB.RULE_TYPE.REQUIRED_STATUS_CHECKS),
})

const rules = zod.array(zod.looseObject({ type: zod.string() }))

const skillChange = zod.object({ from: zod.string(), name: zod.string(), source: zod.string(), to: zod.string() })

const updates = zod.object({
  actions: zod.array(actionChange).readonly(),
  packages: zod.array(outdated).readonly(),
  skills: zod.array(skillChange).readonly(),
})

const verifyHumanReviewArguments = zod.tuple([zod.string()])

const verifyHumanReviewEnvironment = zod.object({
  ACTION: zod.string().min(1),
  GITHUB_REPOSITORY: zod.string().min(1),
  LABELS: zod.string(),
  PULL_REQUEST: zod.string().regex(/^[1-9]\d*$/u),
})

const verifyHumanReviewLabels = zod.array(zod.string())

const verifyIssueLinksClosingIssue = zod.object({
  number: zod.number(),
  repository: zod.object({ name: zod.string() }),
  state: zod.string(),
})

const verifyIssueLinksCommit = zod.object({ commit: zod.object({ message: zod.string(), oid: zod.string() }) })

const verifyIssueLinksEnvironment = zod.object({
  GITHUB_REF: zod
    .string()
    .transform((ref) => openPullRequestOf(ref) ?? queuedPullRequestOf(ref))
    .pipe(zod.string()),
})

const verifyIssueLinksPullRequest = zod.object({
  closingIssuesReferences: zod.object({ nodes: zod.array(verifyIssueLinksClosingIssue) }),
  commits: zod.object({ nodes: zod.array(verifyIssueLinksCommit), totalCount: zod.number() }),
  headRefName: zod.string(),
  title: zod.string(),
})

const verifyIssueLinksResponse = zod.object({ data: zod.object({ repository: zod.object({ pullRequest: verifyIssueLinksPullRequest }) }) })

const verifyPullRequestTemplateClosingIssue = templateIssue.extend({ repository: zod.object({ nameWithOwner: zod.string() }) })

const verifyPullRequestTemplateEnvironment = zod.object({
  GITHUB_REPOSITORY: repositoryName,
  PULL_REQUEST: issueNumber,
})

const verifyPullRequestTemplatePullRequest = zod.object({
  body: zod.string(),
  closingIssuesReferences: zod.object({ nodes: zod.array(verifyPullRequestTemplateClosingIssue) }),
  isCrossRepository: zod.boolean(),
})

const verifyPullRequestTemplateRepository = zod.object({ issueTypes, pullRequest: verifyPullRequestTemplatePullRequest })

const verifyPullRequestTemplateResponse = zod.object({ data: zod.object({ repository: verifyPullRequestTemplateRepository }) })

const writeJourneySummaryArguments = zod.tuple([zod.string().min(1)])

export const ciZodSchemas = {
  behindBy,
  checkRun,
  checkRuns,
  commitHash,
  groupCommit,
  isPullRequest,
  issue,
  issueTypes,
  issues,
  linkPrPreviewEnvironment,
  linkPrPreviewPullRequest,
  noIssue,
  outputCommitTestedArguments,
  outputMergeGroupTestedArguments,
  outputMergeGroupTestedCommit,
  pages,
  parent,
  publishReleaseArguments,
  pullRequestArguments,
  queueBranch,
  reference,
  reportIssueTemplateEnvironment,
  reportIssueTemplateResponse,
  reportUpdatesArguments,
  repositoryEnvironment,
  rules,
  sbom,
  skillChange,
  statusChecksRule,
  submitIndexNowArguments,
  templateIssue,
  updates,
  verifyHumanReviewArguments,
  verifyHumanReviewEnvironment,
  verifyHumanReviewLabels,
  verifyIssueLinksEnvironment,
  verifyIssueLinksResponse,
  verifyPullRequestTemplateEnvironment,
  verifyPullRequestTemplateResponse,
  writeJourneySummaryArguments,
}
