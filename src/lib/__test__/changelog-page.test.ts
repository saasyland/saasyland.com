import { describe, expect, it } from "vite-plus/test"

import { CHANGELOG_DAYS_PER_PAGE, CHANGELOG_FIRST_PAGE } from "~/src/data/changelog"

import { changelogPageCount, changelogPageDays, changelogPageOf, changelogPagePath } from "~/src/lib/changelog-page"

import { ROUTES } from "~/src/routes"

const SECOND_PAGE = CHANGELOG_FIRST_PAGE + 1
const DAYS = Array.from({ length: CHANGELOG_DAYS_PER_PAGE * SECOND_PAGE + 1 }, (_, index) => index)

describe("changelog pages", () => {
  it("keeps the first page at the changelog's own address and numbers the older pages after it", () => {
    expect(changelogPagePath(CHANGELOG_FIRST_PAGE)).toBe(ROUTES.DOCS.PROJECT.CHANGELOG.INDEX)
    expect(changelogPagePath(SECOND_PAGE)).toBe(`${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/${String(SECOND_PAGE)}`)
  })

  it("counts one page for a changelog without days and one more for every further page of days", () => {
    expect(changelogPageCount(0)).toBe(CHANGELOG_FIRST_PAGE)
    expect(changelogPageCount(CHANGELOG_DAYS_PER_PAGE)).toBe(CHANGELOG_FIRST_PAGE)
    expect(changelogPageCount(DAYS.length)).toBe(SECOND_PAGE + 1)
  })

  it("gives each page its days, newest first, and finds the page that holds a day", () => {
    expect(changelogPageDays(DAYS, CHANGELOG_FIRST_PAGE)).toStrictEqual(DAYS.slice(0, CHANGELOG_DAYS_PER_PAGE))
    expect(changelogPageDays(DAYS, SECOND_PAGE + 1)).toStrictEqual([DAYS.length - 1])
    expect(changelogPageOf(0)).toBe(CHANGELOG_FIRST_PAGE)
    expect(changelogPageOf(CHANGELOG_DAYS_PER_PAGE - 1)).toBe(CHANGELOG_FIRST_PAGE)
    expect(changelogPageOf(CHANGELOG_DAYS_PER_PAGE)).toBe(SECOND_PAGE)
  })
})
