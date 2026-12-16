import { LOCALE_CODES, LOCALE_DIRECTIONS, type LocaleCode, type TextDirection } from "~/src/modules/_core/constants/locale"

export const isLocaleCode = (value: string): value is LocaleCode => LOCALE_CODES.has(value)

export const getLocaleDirection = (locale: string): TextDirection => LOCALE_DIRECTIONS.get(locale) ?? "ltr"

export const getLocaleName = (locale: LocaleCode): string => {
  const name = new Intl.DisplayNames([locale], { type: "language" }).of(new Intl.Locale(locale).language) ?? locale

  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)
}
