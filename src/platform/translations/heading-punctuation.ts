import {
  type MessageFormatElement,
  isLiteralElement,
  isPluralElement,
  isSelectElement,
  isTagElement,
  parse,
} from "@formatjs/icu-messageformat-parser"

import { LOCALE, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

export interface SentenceEndings {
  readonly exclamation: string
  readonly question: string
  readonly statement: string
}

const LATIN: SentenceEndings = { exclamation: "!", question: "?", statement: "." }

const JAPANESE: SentenceEndings = { exclamation: "！", question: "？", statement: "。" }

export const SENTENCE_ENDINGS = {
  [LOCALE.DE_DE]: LATIN,
  [LOCALE.EN_US]: LATIN,
  [LOCALE.ES_ES]: LATIN,
  [LOCALE.FR_FR]: LATIN,
  [LOCALE.IT_IT]: LATIN,
  [LOCALE.JA_JP]: JAPANESE,
  [LOCALE.PL_PL]: LATIN,
  [LOCALE.PT_BR]: LATIN,
  [LOCALE.UK_UA]: LATIN,
} as const satisfies Record<SupportedLocale, SentenceEndings>

export const HEADING_ELEMENTS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const

export const VALUE_ELEMENT = "dd"

export const CONTROL_ELEMENTS = ["a", "button", "label", "legend", "option", "th", "Button", "Link"] as const

export const HEADING_STYLES = [
  "text-display-hero",
  "text-display-gate",
  "text-display-blast",
  "text-headline-peak",
  "text-headline-support",
  "text-title-lg",
  "text-title",
] as const

export const LABEL_STYLE = "text-label"

const CLOSING_MARKS = /(?<![\s"'’”»」』)）\]])[\s"'’”»」』)）\]]+$/u

const LAST = -1

const endingsOf = (nodes: readonly MessageFormatElement[]): string[] => {
  const before = nodes.slice(0, LAST)
  const last = nodes.at(LAST)

  if (!last) {
    return [""]
  }

  if (isLiteralElement(last)) {
    const text = last.value.replace(CLOSING_MARKS, "")

    return text.length > 0 ? [text.slice(LAST)] : endingsOf(before)
  }

  if (isTagElement(last)) {
    return endingsOf([...before, ...last.children])
  }

  if (isSelectElement(last) || isPluralElement(last)) {
    return Object.values(last.options).flatMap((option) => endingsOf([...before, ...option.value]))
  }

  return [""]
}

const quoted = (marks: readonly string[]): string => marks.map((mark) => `“${mark}”`).join(", ")

export const headingEndingProblems = ({ locale, value }: { readonly locale: SupportedLocale; readonly value: string }): string[] => {
  const { exclamation, question, statement }: SentenceEndings = SENTENCE_ENDINGS[locale]
  const marks = [statement, question, exclamation]

  if (endingsOf(parse(value)).every((ending) => marks.includes(ending))) {
    return []
  }

  return [`is a heading of a marketing page, so it ends with ${quoted(marks)} in ${locale}`]
}

export const unpunctuatedEndingProblems = ({ locale, value }: { readonly locale: SupportedLocale; readonly value: string }): string[] => {
  const { exclamation, statement }: SentenceEndings = SENTENCE_ENDINGS[locale]
  const marks = [statement, exclamation]

  if (!endingsOf(parse(value)).some((ending) => marks.includes(ending))) {
    return []
  }

  return [`ends with ${quoted(marks)}, which a title, label, link, button or reference heading never does in ${locale}`]
}
