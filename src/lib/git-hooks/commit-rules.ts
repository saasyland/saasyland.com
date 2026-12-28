import { GIT_HOOKS } from "~/src/modules/_core/constants/git-hooks"

const ALLOWED_TYPES = Object.keys(GIT_HOOKS.COMMIT_EMOJIS).join(", ")

const CONVENTIONAL_PATTERN = /^(?<type>[a-z]+)(?:\([^)]*\))?!?:\s/u
const LEADING_EMOJI = /^\p{Extended_Pictographic}/u
const EMOJI_PREFIX = /^\p{Extended_Pictographic}\uFE0F?\s+/u
const GIT_GENERATED_SUBJECT = /^(?:Merge |Revert "|fixup! |squash! |$)/u

export const isSubjectLine = (line: string): boolean => Boolean(line.trim()) && !line.trim().startsWith(GIT_HOOKS.GIT_COMMENT)

export const subjectOf = (message: string): string | undefined =>
  message
    .split("\n")
    .find((line) => isSubjectLine(line))
    ?.trim()

export const typeOf = (subject: string): string => CONVENTIONAL_PATTERN.exec(subject)?.groups?.["type"] ?? ""

export const undecoratedSubject = (subject: string): string => subject.replace(EMOJI_PREFIX, "")

export const isCommitType = (type: string): type is keyof typeof GIT_HOOKS.COMMIT_EMOJIS => Object.hasOwn(GIT_HOOKS.COMMIT_EMOJIS, type)

const isAccepted = (subject: string): boolean =>
  LEADING_EMOJI.test(subject) || GIT_GENERATED_SUBJECT.test(subject) || isCommitType(typeOf(subject))

export const subjectProblems = (subject: string): string[] => {
  if (isAccepted(subject)) {
    return []
  }

  return [
    `The commit title does not start with a type: "${subject}"\n   Expected: <type>(<scope>): <description> (#<issue>)\n   Allowed types: ${ALLOWED_TYPES}`,
  ]
}

export const decoratedSubject = (subject: string): string => {
  const type = typeOf(subject)

  return isCommitType(type) ? `${GIT_HOOKS.COMMIT_EMOJIS[type]} ${subject}` : subject
}
