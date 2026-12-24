import * as zod from "zod"

import { isCommitType, isSubjectLine, typeOf, undecoratedSubject } from "~/src/platform/commit-message"

import { GITHUB_MAIN_BRANCH, GITHUB_REPOSITORY } from "~/src/integrations/github/github.constants"

export const ISSUE_LINKS_DOCS = "https://saasyland.com/docs/conventions/git-workflow#issue-links"

export const BRANCH_FORMAT = "<type>/<issue>-<short-name>"

const PLACEHOLDER = { ISSUE: "<issue>", SHORT_NAME: "<short-name>", TYPE: "<type>" } as const

const REFERENCE = String.raw`(?:${GITHUB_REPOSITORY.OWNER}/(?<repository>[\w.-]+))?#(?<issue>[1-9]\d*)`
const TITLE_REFERENCE = new RegExp(String.raw` \(${REFERENCE}\)$`, "u")
const FOOTER_REFERENCE = new RegExp(String.raw`^Refs ${REFERENCE}[ \t]*$`, "gmu")
const BRANCH_NAME = /^(?<type>[a-z]+)\/(?<issue>[1-9]\d*)-[a-z\d]+(?:-[a-z\d]+)*$/u

const PARAGRAPH_BREAK = /\n[ \t\r]*\n/u
const BRANCH_SEPARATOR = "/"
const LEADING_NUMBER = /^\d+(?:-|$)/u
const NOT_IN_SHORT_NAME = /[^a-z\d]+/gu
const OUTER_HYPHENS = /^-|-$/gu

const issueSchema = zod.coerce.number().int().positive()

const referenceSchema = zod.object({ issue: issueSchema, repository: zod.string().default(GITHUB_REPOSITORY.NAME) })

const branchSchema = zod.object({ issue: issueSchema, type: zod.string().refine((type) => isCommitType(type)) })

export type IssueReference = zod.infer<typeof referenceSchema>

export type NamedBranch = zod.infer<typeof branchSchema>

export const titleReference = (title: string): IssueReference | undefined =>
  referenceSchema.safeParse(TITLE_REFERENCE.exec(title)?.groups).data

const bodyOf = (message: string): string => {
  const lines = message.split("\n")
  const [, ...paragraphs] = lines
    .slice(lines.findIndex((line) => isSubjectLine(line)))
    .join("\n")
    .split(PARAGRAPH_BREAK)

  return paragraphs.join("\n\n")
}

export const footerReferences = (message: string): IssueReference[] =>
  [...bodyOf(message).matchAll(FOOTER_REFERENCE)].map(({ groups }) => referenceSchema.parse(groups))

export const namedBranch = (branch: string): NamedBranch | undefined => branchSchema.safeParse(BRANCH_NAME.exec(branch)?.groups).data

export const referenceText = (reference?: IssueReference): string => {
  if (!reference) {
    return `#${PLACEHOLDER.ISSUE}`
  }

  if (reference.repository === GITHUB_REPOSITORY.NAME) {
    return `#${reference.issue}`
  }

  return `${GITHUB_REPOSITORY.OWNER}/${reference.repository}#${reference.issue}`
}

const shortNameOf = (branch: string): string => {
  const name = branch
    .slice(branch.lastIndexOf(BRANCH_SEPARATOR) + BRANCH_SEPARATOR.length)
    .replace(LEADING_NUMBER, "")
    .toLowerCase()
    .replaceAll(NOT_IN_SHORT_NAME, "-")
    .replaceAll(OUTER_HYPHENS, "")

  return name.length > 0 ? name : PLACEHOLDER.SHORT_NAME
}

export const branchCommand = ({
  branch,
  reference,
  title,
}: {
  readonly branch: string
  readonly reference: IssueReference | undefined
  readonly title: string
}): string => {
  const [prefix = ""] = branch.split(BRANCH_SEPARATOR)
  const type = [prefix, typeOf(undecoratedSubject(title))].find((candidate) => isCommitType(candidate)) ?? PLACEHOLDER.TYPE
  const start = `${type}/${reference?.issue ?? PLACEHOLDER.ISSUE}-`

  if (branch === GITHUB_MAIN_BRANCH) {
    return `git switch -c ${start}${PLACEHOLDER.SHORT_NAME}`
  }

  return `git branch -m ${branch} ${start}${shortNameOf(branch)}`
}
