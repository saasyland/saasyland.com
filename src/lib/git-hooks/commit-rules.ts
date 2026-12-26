export const COMMIT_EMOJIS = {
  build: "🛠️",
  chore: "♻️",
  ci: "⚙️",
  docs: "📚",
  feat: "✨",
  fix: "🐛",
  perf: "🚀",
  refactor: "📦",
  revert: "🗑️",
  style: "💎",
  test: "🚨",
} as const

type CommitType = keyof typeof COMMIT_EMOJIS

const ALLOWED_TYPES = Object.keys(COMMIT_EMOJIS).join(", ")

const CONVENTIONAL_PATTERN = /^(?<type>[a-z]+)(?:\([^)]*\))?!?:\s/u
const LEADING_EMOJI = /^\p{Extended_Pictographic}/u
const EMOJI_PREFIX = /^\p{Extended_Pictographic}\uFE0F?\s+/u
const GIT_GENERATED_SUBJECT = /^(?:Merge |Revert "|fixup! |squash! )/u

export const GIT_COMMENT = "#"

export const isSubjectLine = (line: string): boolean => line.trim() !== "" && !line.trim().startsWith(GIT_COMMENT)

export const subjectOf = (message: string): string => {
  const subject = message.split("\n").find((line) => isSubjectLine(line)) ?? ""

  return subject.trim()
}

export const typeOf = (subject: string): string => CONVENTIONAL_PATTERN.exec(subject)?.groups?.["type"] ?? ""

export const undecoratedSubject = (subject: string): string => subject.replace(EMOJI_PREFIX, "")

export const isCommitType = (type: string): type is CommitType => Object.hasOwn(COMMIT_EMOJIS, type)

const isAccepted = (subject: string): boolean =>
  subject === "" || LEADING_EMOJI.test(subject) || GIT_GENERATED_SUBJECT.test(subject) || isCommitType(typeOf(subject))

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

  return isCommitType(type) ? `${COMMIT_EMOJIS[type]} ${subject}` : subject
}
