import { LOCALES } from "~/src/modules/_core/constants/locale"
import { TEXT_DIRECTION } from "~/src/modules/_core/constants/text-direction"
import type { Locale } from "~/src/modules/_core/types/locale"

export const getLocaleDirection = (locale: string): Locale["direction"] =>
  LOCALES.find(({ code }) => code === locale)?.dir ?? TEXT_DIRECTION.LEFT_TO_RIGHT

export const getLocaleName = (locale: Locale["code"]): string => {
  const name = new Intl.DisplayNames([locale], { type: "language" }).of(new Intl.Locale(locale).language) ?? locale

  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)
}
