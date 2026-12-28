import {
  type MessageFormatElement,
  isLiteralElement,
  isPluralElement,
  isSelectElement,
  isTagElement,
  parse,
} from "@formatjs/icu-messageformat-parser"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"
import type { Translations } from "~/src/modules/_core/types/translations"

const ENDING = /(?<ending>[^\s"'’”»」』)）\]])[\s"'’”»」』)）\]]*$/u

const endingsOf = ([last, ...before]: readonly MessageFormatElement[]): string[] => {
  if (!last) {
    return [""]
  }

  if (isLiteralElement(last)) {
    const { ending } = ENDING.exec(last.value)?.groups ?? {}

    return ending ? [ending] : endingsOf(before)
  }

  if (isTagElement(last)) {
    return endingsOf([...last.children.toReversed(), ...before])
  }

  if (isSelectElement(last) || isPluralElement(last)) {
    return Object.values(last.options).flatMap(({ value }) => endingsOf([...value.toReversed(), ...before]))
  }

  return [""]
}

const quoted = (marks: readonly string[]): string => marks.map((mark) => `“${mark}”`).join(", ")

export const headingEndingProblems = ({ locale, value }: { readonly locale: I18n["locale"]; readonly value: string }): string[] => {
  const { exclamation, question, statement }: Translations["sentenceEndings"] = TRANSLATIONS.SENTENCE_ENDINGS[locale]
  const marks = [statement, question, exclamation]

  if (endingsOf(parse(value).toReversed()).every((ending) => marks.includes(ending))) {
    return []
  }

  return [`is a heading of a marketing page, so it ends with ${quoted(marks)} in ${locale}`]
}

export const unpunctuatedEndingProblems = ({ locale, value }: { readonly locale: I18n["locale"]; readonly value: string }): string[] => {
  const { exclamation, statement }: Translations["sentenceEndings"] = TRANSLATIONS.SENTENCE_ENDINGS[locale]
  const marks = [statement, exclamation]

  if (endingsOf(parse(value).toReversed()).some((ending) => marks.includes(ending))) {
    return [`ends with ${quoted(marks)}, which a title, label, link, button or reference heading never does in ${locale}`]
  }

  return []
}
