import { GERMAN_NAMES, GERMAN_PHRASES, GERMAN_TERMS } from "~/src/platform/translations/german-glossary"
import { POLISH_NAMES, POLISH_PHRASES, POLISH_TERMS } from "~/src/platform/translations/polish-glossary"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { firstDifference } from "~/src/lib/sort-order"

export const STEM_MARK = "|"

const WORD_SEPARATOR = " "
const ENDING = String.raw`[\p{Ll}\p{M}']*`
const WORD_BEFORE = String.raw`(?<![\p{L}\p{M}\p{N}_'/-])`
const COMPOUND_BEFORE = String.raw`(?<![\p{L}\p{M}\p{N}_'/])(?<!(?:^|[^\p{L}\p{M}\p{N}])-)`
const WORD_AFTER = String.raw`(?![\p{L}\p{M}\p{N}_'/-]|\.[\p{L}\p{N}])`
const SENTENCE_START = String.raw`(?<=(?:(?<![\s\S])|\n[^\S\n]*\n|[.!?…]\s+|[|[]|^[^\S\n]*(?:[#>*+-]+|\d+\.))[^\p{L}\n]*)`
const TYPOGRAPHIC_APOSTROPHE = /’/gu
const LOWERCASE_START = /^\p{Ll}/u
const UPPERCASE_START = /^\p{Lu}/u
const COMPOUND_JOINER = "-"

type GlossaryRow = readonly [meaning: string, preferred: readonly string[], never: readonly string[]]

type Quotation = readonly [open: string, close: string]

export interface GlossaryTerm {
  readonly meaning: string
  readonly never: string
  readonly pattern: RegExp
  readonly preferred: readonly string[]
}

export interface GlossaryMatch {
  readonly index: number
  readonly term: GlossaryTerm
  readonly word: string
}

export interface Glossary {
  readonly checkedTerms: readonly GlossaryTerm[]
  readonly contextTerms: readonly string[]
  readonly englishNote: string
  readonly language: string
  readonly locale: SupportedLocale
  readonly quotations: readonly Quotation[]
  readonly rows: readonly GlossaryRow[]
}

export const neverTermText = (term: string): string => term.replaceAll(STEM_MARK, "")

const capitalized = (text: string): string => text.replace(LOWERCASE_START, (letter) => letter.toUpperCase())

const wordPattern = (word: string): string =>
  word.includes(STEM_MARK) ? `${RegExp.escape(word.slice(0, word.indexOf(STEM_MARK)))}${ENDING}` : RegExp.escape(word)

const wordsPattern = (term: string): string =>
  term
    .split(WORD_SEPARATOR)
    .map((word) => wordPattern(word))
    .join(String.raw`\s+`)

const sentenceStartPattern = (term: string): string =>
  `(?=${RegExp.escape(capitalized(term.charAt(0)))})${SENTENCE_START}${WORD_BEFORE}${wordsPattern(capitalized(term))}`

const termPattern = ({ before = WORD_BEFORE, term }: { readonly before?: string; readonly term: string }): RegExp => {
  const words = wordsPattern(term)
  const alternatives = LOWERCASE_START.test(term) ? [words, sentenceStartPattern(term)] : [words]

  return new RegExp(`(?:${before}${alternatives.join("|")})${WORD_AFTER}`, "gmu")
}

const compoundPrefixes = ({ pattern, preferred }: { readonly pattern: RegExp; readonly preferred: readonly string[] }): string[] =>
  preferred.flatMap((text) =>
    [...text.matchAll(pattern)]
      .filter(({ index }) => text.charAt(index - 1) === COMPOUND_JOINER)
      .map(({ index }) => text.slice(text.lastIndexOf(WORD_SEPARATOR, index) + 1, index)),
  )

const neverPattern = ({ preferred, term }: { readonly preferred: readonly string[]; readonly term: string }): RegExp => {
  if (!UPPERCASE_START.test(term)) {
    return termPattern({ term })
  }

  const excluded = compoundPrefixes({ pattern: termPattern({ before: COMPOUND_BEFORE, term }), preferred }).map(
    (prefix) => `(?<!${RegExp.escape(prefix)})`,
  )

  return termPattern({ before: `${COMPOUND_BEFORE}${excluded.join("")}`, term })
}

const glossary = ({ rows, ...language }: Omit<Glossary, "checkedTerms" | "contextTerms">): Glossary => {
  const preferredTerms = rows.flatMap(([, preferred]) => preferred)
  const neverTerms = rows.flatMap(([meaning, preferred, never]) =>
    never.map((term) => ({ meaning, never: neverTermText(term), pattern: neverPattern({ preferred: preferredTerms, term }), preferred })),
  )
  const isPreferredElsewhere = ({ pattern }: GlossaryTerm): boolean => preferredTerms.some((text) => text.search(pattern) >= 0)

  return {
    ...language,
    checkedTerms: neverTerms.filter((term) => !isPreferredElsewhere(term)),
    contextTerms: [...new Set(neverTerms.filter((term) => isPreferredElsewhere(term)).map(({ never }) => never))],
    rows,
  }
}

export const GERMAN_GLOSSARY = glossary({
  englishNote: "engl.",
  language: "German",
  locale: "de-DE",
  quotations: [
    ["„", "“"],
    ["‚", "‘"],
  ],
  rows: [...GERMAN_TERMS, ...GERMAN_NAMES, ...GERMAN_PHRASES],
})

export const POLISH_GLOSSARY = glossary({
  englishNote: "ang.",
  language: "Polish",
  locale: "pl-PL",
  quotations: [["„", "”"]],
  rows: [...POLISH_TERMS, ...POLISH_NAMES, ...POLISH_PHRASES],
})

export const GLOSSARIES = [GERMAN_GLOSSARY, POLISH_GLOSSARY]

export const glossaryMatches = ({
  glossary: { checkedTerms },
  text,
}: {
  readonly glossary: Glossary
  readonly text: string
}): GlossaryMatch[] => {
  const readable = text.replaceAll(TYPOGRAPHIC_APOSTROPHE, "'")
  const matches = checkedTerms
    .flatMap((term) =>
      [...readable.matchAll(term.pattern)].map(({ 0: found, index }) => ({ index, term, word: text.slice(index, index + found.length) })),
    )
    .toSorted((left, right) => firstDifference(left.index - right.index, right.word.length - left.word.length))

  return matches.filter(
    (match, position) =>
      !matches.slice(0, position).some((earlier) => earlier.index + earlier.word.length >= match.index + match.word.length),
  )
}
