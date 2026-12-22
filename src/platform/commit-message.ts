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

const GIT_COMMENT = "#"

export const isSubjectLine = (line: string): boolean => line.trim().length > 0 && !line.trim().startsWith(GIT_COMMENT)

export const subjectOf = (message: string): string => {
  const subject = message.split("\n").find((line) => isSubjectLine(line)) ?? ""

  return subject.trim()
}

const isDecorated = (subject: string): boolean => LEADING_EMOJI.test(subject) || GIT_GENERATED_SUBJECT.test(subject)

export const typeOf = (subject: string): string => CONVENTIONAL_PATTERN.exec(subject)?.groups?.["type"] ?? ""

export const undecoratedSubject = (subject: string): string => subject.replace(EMOJI_PREFIX, "")

export const isCommitType = (type: string): type is CommitType => Object.hasOwn(COMMIT_EMOJIS, type)

export const subjectProblems = (subject: string): string[] => {
  const type = typeOf(subject)

  if (isDecorated(subject) || isCommitType(type)) {
    return []
  }

  if (type.length === 0) {
    return [
      "Commit message does not follow conventional format.",
      "Expected: <type>(<scope>): <description> (#<issue>)",
      `Allowed types: ${ALLOWED_TYPES}`,
    ]
  }

  return [`Unknown commit type: "${type}"`, `Allowed types: ${ALLOWED_TYPES}`]
}

export const decoratedSubject = (subject: string): string => {
  const type = typeOf(subject)

  return isCommitType(type) ? `${COMMIT_EMOJIS[type]} ${subject}` : subject
}
