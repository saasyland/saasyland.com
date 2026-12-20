import { APP_DOMAIN } from "~/src/presentation/branding"

const COOKIE_NAME = `${APP_DOMAIN}_locale`

export const LOCALE = {
  DE_DE: "de-DE",
  EN_US: "en-US",
  ES_ES: "es-ES",
  FR_FR: "fr-FR",
  IT_IT: "it-IT",
  JA_JP: "ja-JP",
  PL_PL: "pl-PL",
  PT_BR: "pt-BR",
  UK_UA: "uk-UA",
} as const

const SUPPORTED_LOCALES = [
  LOCALE.EN_US,
  LOCALE.DE_DE,
  LOCALE.ES_ES,
  LOCALE.FR_FR,
  LOCALE.IT_IT,
  LOCALE.JA_JP,
  LOCALE.PL_PL,
  LOCALE.PT_BR,
  LOCALE.UK_UA,
] as const

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

const DEFAULT_LOCALE: SupportedLocale = LOCALE.EN_US
const DEFAULT_TIMEZONE = "UTC"
const CALENDAR_TIMEZONE = "UTC"
const POSITION_DIGITS = 2

const FORMATS = {
  dateTime: {
    calendarDate: { day: "numeric", month: "short", timeZone: CALENDAR_TIMEZONE, year: "numeric" },
    calendarMonth: { month: "short", timeZone: CALENDAR_TIMEZONE },
    date: { day: "numeric", month: "short", year: "numeric" },
    time: { hour: "numeric", minute: "2-digit", timeZoneName: "short" },
  },
  number: {
    position: { minimumIntegerDigits: POSITION_DIGITS },
  },
} as const satisfies {
  readonly dateTime: Record<string, Intl.DateTimeFormatOptions>
  readonly number: Record<string, Intl.NumberFormatOptions>
}

export const I18N = {
  COOKIE_NAME,
  DEFAULT_LOCALE,
  DEFAULT_TIMEZONE,
  FORMATS,
  SUPPORTED_LOCALES,
} as const
