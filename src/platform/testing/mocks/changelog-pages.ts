import { createElement } from "react"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"

import { CHANGELOG_DAYS_PER_PAGE, CHANGELOG_FIRST_PAGE } from "~/src/data/changelog"

import { changelogPageCount } from "~/src/lib/changelog-page"

const NEWEST_DAY = Date.parse("2026-11-30")
const PAGES_OF_DAYS = 2

const DAYS = Array.from({ length: CHANGELOG_DAYS_PER_PAGE * PAGES_OF_DAYS + 1 }, (_, index) =>
  new Date(NEWEST_DAY - index * MILLISECONDS_PER_DAY).toISOString().slice(0, "YYYY-MM-DD".length),
)

const OLDER_PAGES = Array.from(
  { length: changelogPageCount(DAYS.length) - CHANGELOG_FIRST_PAGE },
  (_, index) => CHANGELOG_FIRST_PAGE + index + 1,
)

export const CHANGELOG_DAYS = Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [locale, DAYS]))

export const CHANGELOG_PAGES = Object.fromEntries(
  I18N.SUPPORTED_LOCALES.flatMap((locale) =>
    OLDER_PAGES.map((page) => [
      `${locale}/${String(page)}.mdx`,
      () =>
        Promise.resolve({
          default: () => createElement("ul", undefined, createElement("li", undefined, `Changes of page ${String(page)}`)),
          toc: [{ depth: 2, title: `Days of page ${String(page)}`, url: `#page-${String(page)}` }],
        }),
    ]),
  ),
)
