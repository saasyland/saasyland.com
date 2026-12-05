import { createElement } from "react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

const DAYS = ["2026-11-16", "2026-11-15", "2026-11-13"]

export const CHANGELOG_DAYS = Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [locale, DAYS]))

export const CHANGELOG_DAY_PAGES = Object.fromEntries(
  I18N.SUPPORTED_LOCALES.flatMap((locale) =>
    DAYS.map((day) => [
      `${locale}/${day}.mdx`,
      () => Promise.resolve({ default: () => createElement("ul", undefined, createElement("li", undefined, `Changes of ${day}`)) }),
    ]),
  ),
)
