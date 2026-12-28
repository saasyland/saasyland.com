import type * as zod from "zod"

import { GITHUB } from "~/src/integrations/github/github.constants"

import type { Ci } from "~/src/modules/_core/types/ci"
import { gitHooksZodSchemas } from "~/src/modules/_core/zod/git-hooks"

import { isCommitType, isSubjectLine, typeOf, undecoratedSubject } from "~/src/lib/git-hooks/commit-rules"

const PLACEHOLDER = { ISSUE: "<issue>", SHORT_NAME: "<short-name>", TYPE: "<type>" } as const

const REFERENCE = String.raw`(?:${GITHUB.REPOSITORY.OWNER}/(?<repository>[\w.-]+))?#(?<issue>[1-9]\d*)`
const TITLE_REFERENCE = new RegExp(String.raw` \(${REFERENCE}\)$`, "u")
const FOOTER_REFERENCE = new RegExp(String.raw`^Refs ${REFERENCE}[ \t]*$`, "gmu")
const BRANCH_NAME = /^(?<type>[a-z]+)\/(?<issue>[1-9]\d*)-[a-z\d]+(?:-[a-z\d]+)*$/u

const PARAGRAPH_BREAK = /\n[ \t\r]*\n/u
const BRANCH_SEPARATOR = "/"
const LEADING_NUMBER = /^\d+(?:-|$)/u
const SHORT_NAME_WORD = /[a-z\d]+/gu

export const titleReference = (title: string): Ci["issueReference"] | undefined =>
  gitHooksZodSchemas.reference.safeParse(TITLE_REFERENCE.exec(title)?.groups).data

const bodyOf = (message: string): string => {
  const lines = message.split("\n")
  const [, ...paragraphs] = lines
    .slice(lines.findIndex((line) => isSubjectLine(line)))
    .join("\n")
    .split(PARAGRAPH_BREAK)

  return paragraphs.join("\n\n")
}

export const footerReferences = (message: string): Ci["issueReference"][] =>
  [...bodyOf(message).matchAll(FOOTER_REFERENCE)].map(({ groups }) => gitHooksZodSchemas.reference.parse(groups))

export const namedBranch = (branch: string): zod.infer<typeof gitHooksZodSchemas.branch> | undefined =>
  gitHooksZodSchemas.branch.safeParse(BRANCH_NAME.exec(branch)?.groups).data

export const referenceText = (reference?: Ci["issueReference"]): string => {
  if (!reference) {
    return `#${PLACEHOLDER.ISSUE}`
  }

  if (reference.repository === GITHUB.REPOSITORY.NAME) {
    return `#${reference.issue}`
  }

  return `${GITHUB.REPOSITORY.OWNER}/${reference.repository}#${reference.issue}`
}

const shortNameOf = (branch: string): string => {
  const words = branch
    .slice(branch.lastIndexOf(BRANCH_SEPARATOR) + BRANCH_SEPARATOR.length)
    .replace(LEADING_NUMBER, "")
    .toLowerCase()
    .match(SHORT_NAME_WORD)

  return words?.join("-") ?? PLACEHOLDER.SHORT_NAME
}

export const branchCommand = ({
  branch,
  reference,
  title,
}: {
  readonly branch: string
  readonly reference: Ci["issueReference"] | undefined
  readonly title: string
}): string => {
  const [prefix = ""] = branch.split(BRANCH_SEPARATOR)
  const type = [prefix, typeOf(undecoratedSubject(title))].find((candidate) => isCommitType(candidate)) ?? PLACEHOLDER.TYPE
  const start = `${type}/${reference?.issue ?? PLACEHOLDER.ISSUE}-`

  if (branch === GITHUB.MAIN_BRANCH) {
    return `git switch -c ${start}${PLACEHOLDER.SHORT_NAME}`
  }

  return `git branch -m ${branch} ${start}${shortNameOf(branch)}`
}
