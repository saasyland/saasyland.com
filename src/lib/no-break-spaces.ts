import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { PRODUCT_NAMES } from "~/src/lib/product-names"

export interface NoBreakSpaceMarks {
  readonly after: readonly string[]
  readonly before: readonly string[]
}

export const SEPARATOR_MARKS = ["·", "–", "—"] as const

const SEPARATORS_ONLY: NoBreakSpaceMarks = { after: [], before: SEPARATOR_MARKS }

export const NO_BREAK_SPACES = {
  "de-DE": SEPARATORS_ONLY,
  "en-US": SEPARATORS_ONLY,
  "es-ES": SEPARATORS_ONLY,
  "fr-FR": { after: ["«"], before: [...SEPARATOR_MARKS, ";", ":", "!", "?", "»"] },
  "it-IT": SEPARATORS_ONLY,
  "ja-JP": SEPARATORS_ONLY,
  "pl-PL": SEPARATORS_ONLY,
  "pt-BR": SEPARATORS_ONLY,
  "uk-UA": SEPARATORS_ONLY,
} as const satisfies Record<SupportedLocale, NoBreakSpaceMarks>

const OTHER_SPACES = [
  { name: "U+0020", space: " " },
  { name: "U+202F", space: "\u202F" },
] as const

const NUMBER_BEFORE_WORD = /(?<![\p{L}\p{N}\-.,:])\p{N}+(?:[.,:]\p{N}+)*[ \u202F]\p{L}+/gu

const ABBREVIATION_BEFORE_NUMBER = /(?<![\p{L}\p{N}])\p{Lu}{2,}[ \u202F]\p{N}+/gu

const problem = ({ locale, mark, name, side }: { locale: SupportedLocale; mark: string; name: string; side: string }): string =>
  `puts ${name} ${side} “${mark}” where ${locale} needs a no-break space, U+00A0`

export const noBreakSpaceProblems = ({ locale, text }: { locale: SupportedLocale; text: string }): string[] => {
  const { after, before }: NoBreakSpaceMarks = NO_BREAK_SPACES[locale]
  const placements = [
    ...before.map((mark) => ({ mark, sequence: (space: string): string => `${space}${mark}`, side: "before" })),
    ...after.map((mark) => ({ mark, sequence: (space: string): string => `${mark}${space}`, side: "after" })),
  ]

  return OTHER_SPACES.flatMap(({ name, space }) =>
    placements.filter(({ sequence }) => text.includes(sequence(space))).map(({ mark, side }) => problem({ locale, mark, name, side })),
  )
}

export const numberSpaceProblems = (text: string): string[] => [
  ...[...text.matchAll(NUMBER_BEFORE_WORD)].map(
    ([sequence]) => `puts another space than U+00A0 in “${sequence}”, where a no-break space keeps the number with the word after it`,
  ),
  ...[...text.matchAll(ABBREVIATION_BEFORE_NUMBER)].map(
    ([sequence]) => `puts another space than U+00A0 in “${sequence}”, where a no-break space keeps the abbreviation with its number`,
  ),
]

export const productNameSpaceProblems = (text: string): string[] =>
  PRODUCT_NAMES.flatMap((name) =>
    OTHER_SPACES.filter(({ space }) => text.includes(name.replaceAll(" ", space))).map(
      ({ name: space }) => `puts ${space} in “${name}”, where a no-break space, U+00A0, keeps the product name on one line`,
    ),
  )
