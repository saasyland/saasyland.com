import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { FORMS_OF_ADDRESS } from "~/src/modules/_core/constants/forms-of-address"

import { capitalized } from "~/src/lib/translations/capitalized"

const IGNORED_TEXT = /https?:\/\/\S+|\]\([^)\s]*\)|「[^「」]*」|『[^『』]*』/gu
const WORD_BEFORE = String.raw`(?<![\p{L}\p{N}])`
const WORD_AFTER = String.raw`(?![\p{L}\p{N}])`
const INSIDE_SENTENCE = String.raw`(?<=[\p{L}\p{N},;][^\S\n]+)`
const SENTENCE_END = "(?=。)"
const LINE_MARKER = String.raw`(?:#+[^\S\n]+|[-*+][^\S\n]+|\d+\.[^\S\n]+)?[¿¡]?`
const ENDS_WITH_LETTER = /\p{L}$/u

const withCapitals = (words: readonly string[]): string[] => words.flatMap((word) => [word, capitalized(word)])

const wholeWord = (word: string): string => `${RegExp.escape(word)}${ENDS_WITH_LETTER.test(word) ? WORD_AFTER : ""}`

const clauseStart = (openers: readonly string[]): string =>
  String.raw`(?<=(?:^|[.!?:;][^\S\n]+${withCapitals(openers)
    .map((opener) => String.raw`|${WORD_BEFORE}${RegExp.escape(opener)}[^\S\n]+`)
    .join("")})${LINE_MARKER})`

const patternOf = ({
  alternatives,
  pattern,
}: {
  readonly alternatives: readonly string[]
  readonly pattern: (alternation: string) => string
}): RegExp[] => (alternatives.length === 0 ? [] : [new RegExp(pattern([...new Set(alternatives)].join("|")), "gmu")])

const patternsOf = ({
  clauseOpeners,
  never,
  neverEndingSentence,
  neverInsideSentence,
  neverStartingClause,
}: (typeof FORMS_OF_ADDRESS)[I18n["locale"]]): RegExp[] => [
  ...patternOf({
    alternatives: withCapitals(never).map((word) => wholeWord(word)),
    pattern: (alternation) => `${WORD_BEFORE}(?:${alternation})`,
  }),
  ...patternOf({
    alternatives: neverInsideSentence.map((word) => wholeWord(word)),
    pattern: (alternation) => `${INSIDE_SENTENCE}(?:${alternation})`,
  }),
  ...patternOf({
    alternatives: neverEndingSentence.map((word) => RegExp.escape(word)),
    pattern: (alternation) => `(?:${alternation})${SENTENCE_END}`,
  }),
  ...patternOf({
    alternatives: withCapitals(neverStartingClause).map((word) => wholeWord(word)),
    pattern: (alternation) => `${clauseStart(clauseOpeners)}(?:${alternation})`,
  }),
]

const compiledPatterns = new Map<I18n["locale"], RegExp[]>()

const patternsFor = (locale: I18n["locale"]): RegExp[] => {
  const compiled = compiledPatterns.get(locale)

  if (compiled) {
    return compiled
  }

  const patterns = patternsOf(FORMS_OF_ADDRESS[locale])
  compiledPatterns.set(locale, patterns)

  return patterns
}

export const formOfAddressProblems = ({ locale, text }: { readonly locale: I18n["locale"]; readonly text: string }): string[] => {
  const readable = text.replaceAll(IGNORED_TEXT, " ")
  const found = new Set(patternsFor(locale).flatMap((pattern) => Array.from(readable.matchAll(pattern), ([word]) => word)))

  return [...found].map((word) => `uses “${word}” where ${locale} addresses the reader as “${FORMS_OF_ADDRESS[locale].form}”`)
}
