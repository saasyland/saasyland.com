import { DEPLOY_SECRETS } from "~/src/modules/_core/constants/deploy-secrets"

const PLACEHOLDER_WORDS: ReadonlySet<string> = new Set(DEPLOY_SECRETS.PLACEHOLDER.WORDS)

const WORD_SEPARATORS = /[\s_-]/gu

const isPlaceholder = (value: string): boolean =>
  DEPLOY_SECRETS.PLACEHOLDER.BRACKETS.some(([open, close]) => value.startsWith(open) && value.endsWith(close)) ||
  PLACEHOLDER_WORDS.has(value.replaceAll(WORD_SEPARATORS, "").toLowerCase())

export const readDeploySecrets = ({
  file,
  names,
  values,
}: {
  readonly file: string
  readonly names: readonly string[]
  readonly values: Readonly<Record<string, string | undefined>>
}): Record<string, string> => {
  const entries = names.map((name): [string, string] => [name, values[name] ?? ""])
  const namesWhere = (matches: (value: string) => boolean): string[] =>
    entries.filter(([, value]) => matches(value.trim())).map(([name]) => name)
  const missing = namesWhere((value) => value.length === 0)
  const placeholders = namesWhere(isPlaceholder)

  const problems = [
    { found: missing, problem: `Set ${missing.join(", ")} in ${file}.` },
    { found: placeholders, problem: `Replace the placeholders in ${file} with the real values of ${placeholders.join(", ")}.` },
  ]
    .filter(({ found }) => found.length > 0)
    .map(({ problem }) => problem)
  const [firstProblem] = problems

  if (firstProblem) {
    throw new Error(problems.join("\n"))
  }

  return Object.fromEntries(entries)
}
