import { LOCALE, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { PRODUCT_NAMES } from "~/src/modules/_core/constants/product-names"

export interface NoBreakSpaceMarks {
  readonly after: readonly string[]
  readonly before: readonly string[]
}

export const SEPARATOR_MARKS = ["·", "–", "—"] as const

export const PERCENT_SIGN = "%"

const SEPARATORS_ONLY: NoBreakSpaceMarks = { after: [], before: SEPARATOR_MARKS }

const SEPARATORS_AND_PERCENT: NoBreakSpaceMarks = { after: [], before: [...SEPARATOR_MARKS, PERCENT_SIGN] }

export const NO_BREAK_SPACES = {
  [LOCALE.DE_DE]: SEPARATORS_AND_PERCENT,
  [LOCALE.EN_US]: SEPARATORS_ONLY,
  [LOCALE.ES_ES]: SEPARATORS_AND_PERCENT,
  [LOCALE.FR_FR]: { after: ["«"], before: [...SEPARATOR_MARKS, ";", ":", "!", "?", "»", PERCENT_SIGN] },
  [LOCALE.IT_IT]: SEPARATORS_ONLY,
  [LOCALE.JA_JP]: SEPARATORS_ONLY,
  [LOCALE.PL_PL]: SEPARATORS_ONLY,
  [LOCALE.PT_BR]: SEPARATORS_ONLY,
  [LOCALE.UK_UA]: SEPARATORS_ONLY,
} as const satisfies Record<SupportedLocale, NoBreakSpaceMarks>

const ORDINARY_SPACE = { name: "U+0020", space: " " } as const

const NARROW_NO_BREAK_SPACE = { name: "U+202F", space: "\u202F" } as const

const OTHER_SPACES = [ORDINARY_SPACE, NARROW_NO_BREAK_SPACE] as const

const SPACES = [ORDINARY_SPACE, { name: "U+00A0", space: "\u00A0" }, NARROW_NO_BREAK_SPACE] as const

const NUMBER_BEFORE_WORD = /(?<![\p{L}\p{N}\-.,:])\p{N}+(?:[.,:]\p{N}+)*[ \u202F]\p{L}+/gu

const ABBREVIATION_BEFORE_NUMBER = /(?<![\p{L}\p{N}])\p{Lu}{2,}[ \u202F]\p{N}+/gu

const SPACE_BEFORE_PERCENT = new RegExp(String.raw`(?<=\p{N})[${SPACES.map(({ space }) => space).join("")}](?=${PERCENT_SIGN})`, "gu")

const problem = ({
  locale,
  mark,
  name,
  side,
}: {
  readonly locale: SupportedLocale
  readonly mark: string
  readonly name: string
  readonly side: string
}): string => `puts ${name} ${side} “${mark}” where ${locale} needs a no-break space, U+00A0`

export const noBreakSpaceProblems = ({ locale, text }: { readonly locale: SupportedLocale; readonly text: string }): string[] => {
  const { after, before }: NoBreakSpaceMarks = NO_BREAK_SPACES[locale]
  const placements = [
    ...before.map((mark) => ({ mark, sequence: (space: string): string => `${space}${mark}`, side: "before" })),
    ...after.map((mark) => ({ mark, sequence: (space: string): string => `${mark}${space}`, side: "after" })),
  ]

  return OTHER_SPACES.flatMap(({ name, space }) =>
    placements.filter(({ sequence }) => text.includes(sequence(space))).map(({ mark, side }) => problem({ locale, mark, name, side })),
  )
}

export const percentSpaceProblems = ({ locale, text }: { readonly locale: SupportedLocale; readonly text: string }): string[] => {
  const { before }: NoBreakSpaceMarks = NO_BREAK_SPACES[locale]

  if (before.includes(PERCENT_SIGN)) {
    return []
  }

  return [...text.matchAll(SPACE_BEFORE_PERCENT)].flatMap(([found]) =>
    SPACES.filter(({ space }) => space === found).map(
      ({ name }) => `puts ${name} before “${PERCENT_SIGN}” where ${locale} writes it right after its number`,
    ),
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
  PRODUCT_NAMES.flatMap((product) =>
    OTHER_SPACES.filter(({ space }) => text.includes(product.replaceAll(" ", space))).map(
      ({ name }) => `puts ${name} in “${product}”, where a no-break space, U+00A0, keeps the product name on one line`,
    ),
  )
