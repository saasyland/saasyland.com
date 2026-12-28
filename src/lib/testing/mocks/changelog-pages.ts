import { createElement } from "react"

import { changelogPageCount } from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME } from "~/src/modules/_core/constants/time"

import { isoDate } from "~/src/lib/time/iso-date"

const NEWEST_DAY = Date.parse("2026-11-30")
const PAGES_OF_DAYS = 2

const DAYS = Array.from({ length: FUMADOCS.CHANGELOG.DAYS_PER_PAGE * PAGES_OF_DAYS + 1 }, (_, index) =>
  isoDate(NEWEST_DAY - index * TIME.MILLISECONDS_PER_DAY),
)

const OLDER_PAGES = Array.from(
  { length: changelogPageCount(DAYS.length) - FUMADOCS.CHANGELOG.FIRST_PAGE },
  (_, index) => FUMADOCS.CHANGELOG.FIRST_PAGE + index + 1,
)

export const CHANGELOG_DAYS = Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [locale, DAYS]))

export const CHANGELOG_PAGES = Object.fromEntries(
  I18N.SUPPORTED_LOCALES.flatMap((locale) =>
    OLDER_PAGES.map((page) => [
      `${locale}/${page}.mdx`,
      () =>
        Promise.resolve({
          default: () => createElement("ul", undefined, createElement("li", undefined, `Changes of page ${page}`)),
          toc: [{ depth: 2, title: `Days of page ${page}`, url: `#page-${page}` }],
        }),
    ]),
  ),
)
