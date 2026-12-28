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
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ROUTES } from "~/src/routes"

const SECOND_PAGE = FUMADOCS.CHANGELOG.FIRST_PAGE + 1
const DAYS = Array.from({ length: FUMADOCS.CHANGELOG.DAYS_PER_PAGE * SECOND_PAGE + 1 }, (_, index) => index)

describe("changelog pages", () => {
  it("keeps the first page at the changelog's own address and numbers the older pages after it", () => {
    expect(changelogPagePath(FUMADOCS.CHANGELOG.FIRST_PAGE)).toBe(ROUTES.DOCS.PROJECT.CHANGELOG.INDEX)
    expect(changelogPagePath(SECOND_PAGE)).toBe(`${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/${SECOND_PAGE}`)
  })

  it("counts one page for a changelog without days and one more for every further page of days", () => {
    expect(changelogPageCount(0)).toBe(FUMADOCS.CHANGELOG.FIRST_PAGE)
    expect(changelogPageCount(FUMADOCS.CHANGELOG.DAYS_PER_PAGE)).toBe(FUMADOCS.CHANGELOG.FIRST_PAGE)
    expect(changelogPageCount(DAYS.length)).toBe(SECOND_PAGE + 1)
  })

  it("gives each page its days, newest first, and finds the page that holds a day", () => {
    expect(changelogPageDays({ days: DAYS, page: FUMADOCS.CHANGELOG.FIRST_PAGE })).toStrictEqual(
      DAYS.slice(0, FUMADOCS.CHANGELOG.DAYS_PER_PAGE),
    )
    expect(changelogPageDays({ days: DAYS, page: SECOND_PAGE + 1 })).toStrictEqual([DAYS.length - 1])
    expect(changelogPageOf(0)).toBe(FUMADOCS.CHANGELOG.FIRST_PAGE)
    expect(changelogPageOf(FUMADOCS.CHANGELOG.DAYS_PER_PAGE - 1)).toBe(FUMADOCS.CHANGELOG.FIRST_PAGE)
    expect(changelogPageOf(FUMADOCS.CHANGELOG.DAYS_PER_PAGE)).toBe(SECOND_PAGE)
  })

  it("links the first page, the last and the pages beside the current one, and leaves out the rest", () => {
    expect(changelogPagerPages({ page: FUMADOCS.CHANGELOG.FIRST_PAGE, pages: 1 })).toStrictEqual([1])
    expect(changelogPagerPages({ page: FUMADOCS.CHANGELOG.FIRST_PAGE, pages: 9 })).toStrictEqual([1, 2, 9])
    expect(changelogPagerPages({ page: 5, pages: 9 })).toStrictEqual([1, 4, 5, 6, 9])
  })

  it("names a day and a month in the reader's locale, capitalised, by the UTC date", () => {
    expect(
      changelogDateName({ date: "2026-12-09", format: I18N.FORMATS.dateTime.calendarWeekdayLong, locale: I18N.SUPPORTED_LOCALE.EN_US }),
    ).toBe("Wednesday, December 9, 2026")
    expect(
      changelogDateName({ date: "2026-12-09", format: I18N.FORMATS.dateTime.calendarWeekday, locale: I18N.SUPPORTED_LOCALE.PL_PL }),
    ).toBe("Środa, 9 grudnia")
    expect(
      changelogDateName({ date: "2026-12", format: I18N.FORMATS.dateTime.calendarMonthLong, locale: I18N.SUPPORTED_LOCALE.DE_DE }),
    ).toBe("Dezember 2026")
  })

  it("starts a month at the newest day of it, and at the first day of the list", () => {
    const dates = ["2026-12-01", "2026-11-30", "2026-11-29"]

    expect(changelogMonthOf("2026-12-01")).toBe("2026-12")
    expect(dates.map((_, index) => startsChangelogMonth({ dates, index }))).toStrictEqual([true, true, false])
    expect(startsChangelogMonth({ dates: [], index: 0 })).toBe(false)
  })
})
