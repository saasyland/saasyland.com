import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { GERMAN_GLOSSARY } from "~/src/modules/_core/constants/german-glossary"
import { POLISH_GLOSSARY } from "~/src/modules/_core/constants/polish-glossary"
import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"
import type { Translations } from "~/src/modules/_core/types/translations"

import { firstDifference } from "~/src/lib/collections/sort-order"
import { capitalized } from "~/src/lib/translations/capitalized"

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

export const neverTermText = (term: string): string => term.replaceAll(TRANSLATIONS.STEM_MARK, "")

const wordPattern = (word: string): string => {
  if (word.includes(TRANSLATIONS.STEM_MARK)) {
    return `${RegExp.escape(word.slice(0, word.indexOf(TRANSLATIONS.STEM_MARK)))}${ENDING}`
  }

  return RegExp.escape(word)
}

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
  if (UPPERCASE_START.test(term)) {
    const excluded = compoundPrefixes({ pattern: termPattern({ before: COMPOUND_BEFORE, term }), preferred }).map(
      (prefix) => `(?<!${RegExp.escape(prefix)})`,
    )

    return termPattern({ before: `${COMPOUND_BEFORE}${excluded.join("")}`, term })
  }

  return termPattern({ term })
}

const glossary = ({ rows, ...language }: Omit<Translations["glossary"], "checkedTerms" | "contextTerms">): Translations["glossary"] => {
  const preferredTerms = rows.flatMap(([, preferred]) => preferred)
  const neverTerms = rows.flatMap(([meaning, preferred, never]) =>
    never.map((term) => ({ meaning, never: neverTermText(term), pattern: neverPattern({ preferred: preferredTerms, term }), preferred })),
  )
  const isPreferredElsewhere = ({ pattern }: Translations["glossaryTerm"]): boolean =>
    preferredTerms.some((text) => text.search(pattern) >= 0)

  return {
    ...language,
    checkedTerms: neverTerms.filter((term) => !isPreferredElsewhere(term)),
    contextTerms: [...new Set(neverTerms.filter((term) => isPreferredElsewhere(term)).map(({ never }) => never))],
    rows,
  }
}

export const germanGlossary = glossary({
  englishNote: "engl.",
  language: "German",
  locale: I18N.SUPPORTED_LOCALE.DE_DE,
  quotations: [
    ["„", "“"],
    ["‚", "‘"],
  ],
  rows: [...GERMAN_GLOSSARY.TERMS, ...GERMAN_GLOSSARY.NAMES, ...GERMAN_GLOSSARY.PHRASES],
})

export const polishGlossary = glossary({
  englishNote: "ang.",
  language: "Polish",
  locale: I18N.SUPPORTED_LOCALE.PL_PL,
  quotations: [["„", "”"]],
  rows: [...POLISH_GLOSSARY.TERMS, ...POLISH_GLOSSARY.NAMES, ...POLISH_GLOSSARY.PHRASES],
})

export const glossaries = [germanGlossary, polishGlossary]

export const glossaryMatches = ({
  glossary: { checkedTerms },
  text,
}: {
  readonly glossary: Translations["glossary"]
  readonly text: string
}): {
  readonly index: number
  readonly term: Translations["glossaryTerm"]
  readonly word: string
}[] => {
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
