import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { isSupportedLocale } from "~/src/integrations/use-intl/i18n.paths"

import { LOCALE_STATE } from "~/src/modules/_core/constants/locale"
import type { EditableListItem } from "~/src/modules/_core/utils/localized-text"

export type LocaleState = (typeof LOCALE_STATE)[keyof typeof LOCALE_STATE]

export type LocalizedValue = Partial<Record<SupportedLocale, string | readonly EditableListItem[]>>

export type LocalizedEntry = LocalizedValue | readonly LocalizedValue[]

export interface LocaleStatus {
  readonly id: SupportedLocale
  readonly state: LocaleState
}

export interface LocaleField {
  readonly locale: SupportedLocale
  readonly value: LocalizedValue
}

export interface FormErrors {
  readonly errorMap: { readonly onChange?: unknown }
  readonly fieldMeta: Readonly<Partial<Record<string, { readonly isBlurred: boolean }>>>
}

const PATH_SEPARATOR = /[.[\]]/u

export const isFilled = ({ locale, value }: LocaleField): boolean => {
  const text = value[locale]
  if (typeof text === "string") {
    return text.trim().length > 0
  }

  return text?.some((item) => item.text.trim().length > 0) ?? false
}

export const localeOfPath = (path: string): SupportedLocale | undefined =>
  path.split(PATH_SEPARATOR).find((segment): segment is SupportedLocale => isSupportedLocale(segment))

export const invalidLocales = ({ errorMap, fieldMeta }: FormErrors): readonly SupportedLocale[] => {
  const paths = errorMap.onChange instanceof Object ? Object.keys(errorMap.onChange) : []
  const invalid = new Set(paths.filter((path) => fieldMeta[path]?.isBlurred === true).map((path) => localeOfPath(path)))

  return I18N.SUPPORTED_LOCALES.filter((locale) => invalid.has(locale))
}

const stateOf = ({
  invalid,
  locale,
  sources,
}: {
  readonly invalid: readonly SupportedLocale[]
  readonly locale: SupportedLocale
  readonly sources: readonly LocalizedValue[]
}): LocaleState => {
  if (invalid.includes(locale)) {
    return LOCALE_STATE.INVALID
  }

  const filled = sources.filter((value) => isFilled({ locale, value })).length
  if (filled === 0) {
    return LOCALE_STATE.MISSING
  }

  return filled === sources.length ? LOCALE_STATE.COMPLETE : LOCALE_STATE.PARTIAL
}

export const localeStatuses = ({
  invalid,
  values,
}: {
  readonly invalid: readonly SupportedLocale[]
  readonly values: readonly LocalizedValue[]
}): readonly LocaleStatus[] => {
  const sources = values.filter((value) => isFilled({ locale: I18N.DEFAULT_LOCALE, value }))

  return I18N.SUPPORTED_LOCALES.map((id) => ({ id, state: stateOf({ invalid, locale: id, sources }) }))
}
