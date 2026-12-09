import { CHANGELOG_DAYS_PER_PAGE, CHANGELOG_FIRST_PAGE } from "../data/changelog"
import { ROUTES } from "../routes.ts"

export const changelogPagePath = (page: number): string =>
  page > CHANGELOG_FIRST_PAGE ? `${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/${String(page)}` : ROUTES.DOCS.PROJECT.CHANGELOG.INDEX

export const changelogPageCount = (days: number): number => Math.max(CHANGELOG_FIRST_PAGE, Math.ceil(days / CHANGELOG_DAYS_PER_PAGE))

export const changelogPageDays = <Day>(days: readonly Day[], page: number): Day[] =>
  days.slice((page - CHANGELOG_FIRST_PAGE) * CHANGELOG_DAYS_PER_PAGE, page * CHANGELOG_DAYS_PER_PAGE)

export const changelogPageOf = (dayIndex: number): number => CHANGELOG_FIRST_PAGE + Math.floor(dayIndex / CHANGELOG_DAYS_PER_PAGE)
