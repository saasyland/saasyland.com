import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { THEME } from "~/src/modules/_core/constants/theme"

import { DESKTOP_VIEWPORT, PHONE_VIEWPORT } from "~/e2e/data/viewports"
import type { E2e } from "~/e2e/e2e.types"

export const VISUAL_PROJECT = "visual"

export const VISUAL_BROWSER_VARIABLE = "PLAYWRIGHT_VISUAL_BROWSER"

export const VISUAL_SPECS = /visual-[\w-]+\.spec\.ts$/u

export const VISUAL_SNAPSHOT_PATH = "{testDir}/__screenshots__/{testFileName}/{arg}{ext}"

export const VISUAL_MAX_DIFF_PIXEL_RATIO = 0.0002

export const VISUAL_COLOR_SCHEME = THEME.NAME.DARK

export const VISUAL_TIMEZONE = I18N.DEFAULT_TIMEZONE

export const VISUAL_COUNTS = ["adminSections", "e2eSpecs", "e2eTests", "testFiles", "uiComponents"] as const

export const VISUAL_COUNT_PLACEHOLDER = "0000"

export const VISUAL_VIEWPORTS = {
  DESKTOP: DESKTOP_VIEWPORT,
  PHONE: PHONE_VIEWPORT,
} as const

export const VISUAL_LOCALES = [
  I18N.SUPPORTED_LOCALE.EN_US,
  I18N.SUPPORTED_LOCALE.DE_DE,
  I18N.SUPPORTED_LOCALE.PL_PL,
] as const satisfies readonly I18n["locale"][]

const [ENGLISH, LONGEST_WORDS_LOCALE] = VISUAL_LOCALES

export const COPY_MATRIX = VISUAL_LOCALES.flatMap((locale) => Object.values(VISUAL_VIEWPORTS).map((viewport) => ({ locale, viewport })))

export const APP_MATRIX = [
  { locale: ENGLISH, viewport: VISUAL_VIEWPORTS.DESKTOP },
  { locale: ENGLISH, viewport: VISUAL_VIEWPORTS.PHONE },
  { locale: LONGEST_WORDS_LOCALE, viewport: VISUAL_VIEWPORTS.DESKTOP },
] as const

export const BLOG_CARD_MATRIX = [
  { locale: ENGLISH, viewport: VISUAL_VIEWPORTS.DESKTOP },
  ...VISUAL_LOCALES.map((locale) => ({ locale, viewport: VISUAL_VIEWPORTS.PHONE })),
] as const

export const visualName = ({
  locale,
  target,
  viewport,
}: {
  readonly locale: E2e["visualLocale"]
  readonly target: string
  readonly viewport: E2e["visualViewport"]
}): string => `${target}-${locale}-${viewport.width}.png`
