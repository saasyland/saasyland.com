import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { isSupportedLocale } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"

const PATH_SEPARATOR = /[.[\]]/u

export const isFilled = ({ locale, value }: { readonly locale: I18n["locale"]; readonly value: LocalizedText["formValue"] }): boolean => {
  const text = value[locale]
  if (typeof text === "string") {
    return Boolean(text.trim())
  }

  return text?.some((item) => Boolean(item.text.trim())) ?? false
}

export const localeOfField = (path: string): I18n["locale"] | undefined =>
  path.split(PATH_SEPARATOR).find((segment): segment is I18n["locale"] => isSupportedLocale(segment))

export const invalidLocales = ({ errorMap, fieldMeta }: LocalizedText["formErrors"]): readonly I18n["locale"][] => {
  const paths = errorMap.onChange instanceof Object ? Object.keys(errorMap.onChange) : []
  const invalid = new Set(paths.filter((path) => fieldMeta[path]?.isBlurred === true).map((path) => localeOfField(path)))

  return I18N.SUPPORTED_LOCALES.filter((locale) => invalid.has(locale))
}

const stateOf = ({
  invalid,
  locale,
  sources,
}: {
  readonly invalid: readonly I18n["locale"][]
  readonly locale: I18n["locale"]
  readonly sources: readonly LocalizedText["formValue"][]
}): LocalizedText["localeState"] => {
  if (invalid.includes(locale)) {
    return LOCALIZED_TEXT.STATE.INVALID
  }

  const filled = sources.filter((value) => isFilled({ locale, value })).length
  if (filled === 0) {
    return LOCALIZED_TEXT.STATE.MISSING
  }

  return filled === sources.length ? LOCALIZED_TEXT.STATE.COMPLETE : LOCALIZED_TEXT.STATE.PARTIAL
}

export const localeStatuses = ({
  invalid,
  values,
}: {
  readonly invalid: readonly I18n["locale"][]
  readonly values: readonly LocalizedText["formValue"][]
}): readonly LocalizedText["localeStatus"][] => {
  const sources = values.filter((value) => isFilled({ locale: I18N.DEFAULT_LOCALE, value }))

  return I18N.SUPPORTED_LOCALES.map((id) => ({ id, state: stateOf({ invalid, locale: id, sources }) }))
}
