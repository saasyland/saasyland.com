import { describe, expect, it } from "vite-plus/test"

import {
  changelogDateName,
  changelogMonthOf,
  changelogPageCount,
  changelogPageDays,
  changelogPageOf,
  changelogPagePath,
  changelogPagerPages,
  startsChangelogMonth,
} from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { CHANGELOG_DATE_FORMAT } from "~/src/integrations/fumadocs/fumadocs.constants"

import { CHANGELOG_DAYS_PER_PAGE, CHANGELOG_FIRST_PAGE } from "~/src/data/changelog"

import { ROUTES } from "~/src/routes"

const SECOND_PAGE = CHANGELOG_FIRST_PAGE + 1
const DAYS = Array.from({ length: CHANGELOG_DAYS_PER_PAGE * SECOND_PAGE + 1 }, (_, index) => index)

describe("changelog pages", () => {
  it("keeps the first page at the changelog's own address and numbers the older pages after it", () => {
    expect(changelogPagePath(CHANGELOG_FIRST_PAGE)).toBe(ROUTES.DOCS.PROJECT.CHANGELOG.INDEX)
    expect(changelogPagePath(SECOND_PAGE)).toBe(`${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/${SECOND_PAGE}`)
  })

  it("counts one page for a changelog without days and one more for every further page of days", () => {
    expect(changelogPageCount(0)).toBe(CHANGELOG_FIRST_PAGE)
    expect(changelogPageCount(CHANGELOG_DAYS_PER_PAGE)).toBe(CHANGELOG_FIRST_PAGE)
    expect(changelogPageCount(DAYS.length)).toBe(SECOND_PAGE + 1)
  })

  it("gives each page its days, newest first, and finds the page that holds a day", () => {
    expect(changelogPageDays({ days: DAYS, page: CHANGELOG_FIRST_PAGE })).toStrictEqual(DAYS.slice(0, CHANGELOG_DAYS_PER_PAGE))
    expect(changelogPageDays({ days: DAYS, page: SECOND_PAGE + 1 })).toStrictEqual([DAYS.length - 1])
    expect(changelogPageOf(0)).toBe(CHANGELOG_FIRST_PAGE)
    expect(changelogPageOf(CHANGELOG_DAYS_PER_PAGE - 1)).toBe(CHANGELOG_FIRST_PAGE)
    expect(changelogPageOf(CHANGELOG_DAYS_PER_PAGE)).toBe(SECOND_PAGE)
  })

  it("links the first page, the last and the pages beside the current one, and leaves out the rest", () => {
    expect(changelogPagerPages({ page: CHANGELOG_FIRST_PAGE, pages: 1 })).toStrictEqual([1])
    expect(changelogPagerPages({ page: CHANGELOG_FIRST_PAGE, pages: 9 })).toStrictEqual([1, 2, 9])
    expect(changelogPagerPages({ page: 5, pages: 9 })).toStrictEqual([1, 4, 5, 6, 9])
  })

  it("names a day and a month in the reader's locale, capitalised, by the UTC date", () => {
    expect(changelogDateName({ date: "2026-12-09", format: CHANGELOG_DATE_FORMAT.DAY, locale: "en-US" })).toBe(
      "Wednesday, December 9, 2026",
    )
    expect(changelogDateName({ date: "2026-12-09", format: CHANGELOG_DATE_FORMAT.DAY_OF_MONTH, locale: "pl-PL" })).toBe("Środa, 9 grudnia")
    expect(changelogDateName({ date: "2026-12", format: CHANGELOG_DATE_FORMAT.MONTH, locale: "de-DE" })).toBe("Dezember 2026")
  })

  it("starts a month at the newest day of it, and at the first day of the list", () => {
    const dates = ["2026-12-01", "2026-11-30", "2026-11-29"]

    expect(changelogMonthOf("2026-12-01")).toBe("2026-12")
    expect(dates.map((_, index) => startsChangelogMonth({ dates, index }))).toStrictEqual([true, true, false])
    expect(startsChangelogMonth({ dates: [], index: 0 })).toBe(false)
  })
})
