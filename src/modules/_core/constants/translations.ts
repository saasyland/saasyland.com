import { I18N } from "~/src/integrations/use-intl/i18n.constants"

const LATIN_ENDINGS = { exclamation: "!", question: "?", statement: "." } as const

const PERCENT_SIGN = "%"

const SEPARATOR_MARKS = ["·", "–", "—"] as const

const SEPARATORS_AND_PERCENT = { after: [], before: [...SEPARATOR_MARKS, PERCENT_SIGN] } as const

const SEPARATORS_ONLY = { after: [], before: SEPARATOR_MARKS } as const

export const TRANSLATIONS = {
  CONTROL_ELEMENTS: ["a", "button", "label", "legend", "option", "th", "Button", "Link"],
  HEADING_ELEMENTS: ["h1", "h2", "h3", "h4", "h5", "h6"],
  HEADING_STYLES: [
    "text-display-hero",
    "text-display-gate",
    "text-display-blast",
    "text-headline-peak",
    "text-headline-support",
    "text-title-lg",
    "text-title",
  ],
  KEY_SEPARATOR: ".",
  LABEL_STYLE: "text-label",
  NO_BREAK_SPACES: {
    [I18N.SUPPORTED_LOCALE.DE_DE]: SEPARATORS_AND_PERCENT,
    [I18N.SUPPORTED_LOCALE.EN_US]: SEPARATORS_ONLY,
    [I18N.SUPPORTED_LOCALE.ES_ES]: SEPARATORS_AND_PERCENT,
    [I18N.SUPPORTED_LOCALE.FR_FR]: { after: ["«"], before: [...SEPARATOR_MARKS, ";", ":", "!", "?", "»", PERCENT_SIGN] },
    [I18N.SUPPORTED_LOCALE.IT_IT]: SEPARATORS_ONLY,
    [I18N.SUPPORTED_LOCALE.JA_JP]: SEPARATORS_ONLY,
    [I18N.SUPPORTED_LOCALE.PL_PL]: SEPARATORS_ONLY,
    [I18N.SUPPORTED_LOCALE.PT_BR]: SEPARATORS_ONLY,
    [I18N.SUPPORTED_LOCALE.UK_UA]: SEPARATORS_ONLY,
  },
  PAGE_KIND: { MARKETING: "marketing", REFERENCE: "reference" },
  PERCENT_SIGN,
  RENDER_ROLE: { HEADING: "heading", LABEL: "label", TEXT: "text" },
  SENTENCE_ENDINGS: {
    [I18N.SUPPORTED_LOCALE.DE_DE]: LATIN_ENDINGS,
    [I18N.SUPPORTED_LOCALE.EN_US]: LATIN_ENDINGS,
    [I18N.SUPPORTED_LOCALE.ES_ES]: LATIN_ENDINGS,
    [I18N.SUPPORTED_LOCALE.FR_FR]: LATIN_ENDINGS,
    [I18N.SUPPORTED_LOCALE.IT_IT]: LATIN_ENDINGS,
    [I18N.SUPPORTED_LOCALE.JA_JP]: { exclamation: "！", question: "？", statement: "。" },
    [I18N.SUPPORTED_LOCALE.PL_PL]: LATIN_ENDINGS,
    [I18N.SUPPORTED_LOCALE.PT_BR]: LATIN_ENDINGS,
    [I18N.SUPPORTED_LOCALE.UK_UA]: LATIN_ENDINGS,
  },
  STEM_MARK: "|",
  TRANSLATOR_METHOD: { CALL: "call", HAS: "has", MARKUP: "markup", RAW: "raw", RICH: "rich" },
  VALUE_ELEMENT: "dd",
  VERSION_CONNECTORS: {
    [I18N.SUPPORTED_LOCALE.DE_DE]: ["auf", "von"],
    [I18N.SUPPORTED_LOCALE.EN_US]: ["to", "from", "at"],
    [I18N.SUPPORTED_LOCALE.ES_ES]: ["a", "a la", "de", "de la", "en", "en la"],
    [I18N.SUPPORTED_LOCALE.FR_FR]: ["à", "à la", "de", "de la", "en"],
    [I18N.SUPPORTED_LOCALE.IT_IT]: ["a", "alla", "da", "dalla"],
    [I18N.SUPPORTED_LOCALE.JA_JP]: ["を", "は", "から"],
    [I18N.SUPPORTED_LOCALE.PL_PL]: ["na", "do", "z"],
    [I18N.SUPPORTED_LOCALE.PT_BR]: ["para a", "da", "na"],
    [I18N.SUPPORTED_LOCALE.UK_UA]: ["на", "до", "з", "— на", "— до"],
  },
  WHOLE_KEY: ["", ""],
} as const
