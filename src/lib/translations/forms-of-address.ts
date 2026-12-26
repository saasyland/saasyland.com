import { LOCALE, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { capitalized } from "~/src/lib/translations/capitalized"

export interface FormOfAddress {
  readonly form: string
  readonly never: readonly string[]
  readonly neverInsideSentence: readonly string[]
  readonly neverEndingSentence: readonly string[]
  readonly neverStartingClause: readonly string[]
  readonly clauseOpeners: readonly string[]
}

const NOTHING: readonly string[] = []

export const FORMS_OF_ADDRESS = {
  [LOCALE.DE_DE]: {
    clauseOpeners: NOTHING,
    form: "du",
    never: NOTHING,
    neverEndingSentence: NOTHING,
    neverInsideSentence: [
      "Sie",
      "Ihr",
      "Ihre",
      "Ihrem",
      "Ihren",
      "Ihrer",
      "Ihres",
      "Ihnen",
      "Du",
      "Dich",
      "Dir",
      "Dein",
      "Deine",
      "Deinem",
      "Deinen",
      "Deiner",
      "Deines",
    ],
    neverStartingClause: NOTHING,
  },
  [LOCALE.EN_US]: {
    clauseOpeners: NOTHING,
    form: "you",
    never: NOTHING,
    neverEndingSentence: NOTHING,
    neverInsideSentence: NOTHING,
    neverStartingClause: NOTHING,
  },
  [LOCALE.ES_ES]: {
    clauseOpeners: ["así que", "por eso", "por lo tanto", "por tanto"],
    form: "tú",
    never: ["usted", "ustedes", "Ud.", "Uds.", "Vd.", "Vds.", "vosotros", "vosotras", "vuestro", "vuestra", "vuestros", "vuestras"],
    neverEndingSentence: NOTHING,
    neverInsideSentence: NOTHING,
    neverStartingClause: [
      "abra",
      "acceda",
      "actualice",
      "añada",
      "asegúrese",
      "borre",
      "cambie",
      "cancele",
      "compruebe",
      "confirme",
      "consulte",
      "copie",
      "defina",
      "descargue",
      "desactive",
      "detenga",
      "edite",
      "ejecute",
      "elija",
      "elimine",
      "escriba",
      "espere",
      "guarde",
      "haga",
      "inicie",
      "instale",
      "introduzca",
      "lea",
      "mire",
      "pegue",
      "ponga",
      "pruebe",
      "pulse",
      "reinicie",
      "revise",
      "seleccione",
      "siga",
      "utilice",
      "vaya",
      "vea",
      "visite",
      "vuelva",
    ],
  },
  [LOCALE.FR_FR]: {
    clauseOpeners: NOTHING,
    form: "vous",
    never: ["tu", "te", "toi", "ta", "tes", "t'", "t’"],
    neverEndingSentence: NOTHING,
    neverInsideSentence: NOTHING,
    neverStartingClause: NOTHING,
  },
  [LOCALE.IT_IT]: {
    clauseOpeners: NOTHING,
    form: "tu",
    never: ["voi", "vostro", "vostra", "vostri", "vostre"],
    neverEndingSentence: NOTHING,
    neverInsideSentence: ["Lei", "Suo", "Sua", "Suoi", "Sue"],
    neverStartingClause: NOTHING,
  },
  [LOCALE.JA_JP]: {
    clauseOpeners: NOTHING,
    form: "です・ます",
    never: NOTHING,
    neverEndingSentence: ["だ", "だった", "だろう", "である", "であった", "であろう", "ではない", "ではなかった"],
    neverInsideSentence: NOTHING,
    neverStartingClause: NOTHING,
  },
  [LOCALE.PL_PL]: {
    clauseOpeners: NOTHING,
    form: "Ty",
    never: NOTHING,
    neverEndingSentence: NOTHING,
    neverInsideSentence: [
      "Pan",
      "Pana",
      "Panu",
      "Panem",
      "Pani",
      "Panią",
      "Państwo",
      "Państwa",
      "Państwu",
      "Państwem",
      "ty",
      "twój",
      "twoja",
      "twoje",
      "twojego",
      "twojej",
      "twojemu",
      "twoim",
      "twoją",
      "twoi",
      "twoich",
      "twoimi",
      "cię",
      "ciebie",
      "tobie",
      "tobą",
    ],
    neverStartingClause: NOTHING,
  },
  [LOCALE.PT_BR]: {
    clauseOpeners: NOTHING,
    form: "você",
    never: ["tu", "te", "ti", "teu", "tua", "teus", "tuas", "contigo"],
    neverEndingSentence: NOTHING,
    neverInsideSentence: NOTHING,
    neverStartingClause: NOTHING,
  },
  [LOCALE.UK_UA]: {
    clauseOpeners: NOTHING,
    form: "ви",
    never: [
      "ти",
      "тебе",
      "тобі",
      "тобою",
      "твій",
      "твоя",
      "твоє",
      "твої",
      "твого",
      "твоєї",
      "твоєму",
      "твоїй",
      "твоїм",
      "твоїх",
      "твоїми",
      "твою",
    ],
    neverEndingSentence: NOTHING,
    neverInsideSentence: [
      "Ви",
      "Вас",
      "Вам",
      "Вами",
      "Ваш",
      "Ваша",
      "Ваше",
      "Ваші",
      "Вашого",
      "Вашої",
      "Вашому",
      "Вашій",
      "Вашим",
      "Ваших",
      "Вашими",
      "Вашу",
    ],
    neverStartingClause: NOTHING,
  },
} as const satisfies Record<SupportedLocale, FormOfAddress>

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

const patternsOf = ({ clauseOpeners, never, neverEndingSentence, neverInsideSentence, neverStartingClause }: FormOfAddress): RegExp[] => [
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

const compiledPatterns = new Map<SupportedLocale, RegExp[]>()

const patternsFor = (locale: SupportedLocale): RegExp[] => {
  const compiled = compiledPatterns.get(locale)

  if (compiled) {
    return compiled
  }

  const patterns = patternsOf(FORMS_OF_ADDRESS[locale])
  compiledPatterns.set(locale, patterns)

  return patterns
}

export const formOfAddressProblems = ({ locale, text }: { readonly locale: SupportedLocale; readonly text: string }): string[] => {
  const readable = text.replaceAll(IGNORED_TEXT, " ")
  const found = new Set(patternsFor(locale).flatMap((pattern) => Array.from(readable.matchAll(pattern), ([word]) => word)))

  return [...found].map((word) => `uses “${word}” where ${locale} addresses the reader as “${FORMS_OF_ADDRESS[locale].form}”`)
}
