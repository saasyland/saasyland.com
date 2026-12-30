import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "../../../src/integrations/use-intl/i18n.types"
import { FPS } from "../timing"

export const SAMPLED_LOCALES = ["en-US", "de-DE", "pl-PL", "ja-JP", "es-ES", "fr-FR"] as const satisfies readonly I18n["locale"][]

const SAMPLE_NUMBER = 1_234_567.89
const SAMPLE_DATE = new Date(Date.UTC(2026, 7, 12, 9, 41))

const CYCLE = 1.2 * FPS + 0.13 * FPS

export const sampleAt = (frame: number): { elapsed: number; locale: I18n["locale"] } => {
  const index = Math.min(SAMPLED_LOCALES.length - 1, Math.floor(frame / CYCLE))

  return { elapsed: frame - index * CYCLE, locale: SAMPLED_LOCALES[index] ?? I18N.DEFAULT_LOCALE }
}

export const formatSample = (locale: I18n["locale"]): { date: string; language: string; number: string } => ({
  date: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: I18N.DEFAULT_TIMEZONE, year: "numeric" }).format(
    SAMPLE_DATE,
  ),
  language: new Intl.DisplayNames([locale], { type: "language" }).of(new Intl.Locale(locale).language) ?? locale,
  number: new Intl.NumberFormat(locale).format(SAMPLE_NUMBER),
})
