import { CHANGELOG_DAYS_PER_PAGE, CHANGELOG_FIRST_PAGE } from "../data/changelog"
import { ROUTES } from "../routes.ts"

export const changelogPagePath = (page: number): string =>
  page > CHANGELOG_FIRST_PAGE ? `${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/${String(page)}` : ROUTES.DOCS.PROJECT.CHANGELOG.INDEX

export const changelogPageCount = (days: number): number => Math.max(CHANGELOG_FIRST_PAGE, Math.ceil(days / CHANGELOG_DAYS_PER_PAGE))

export const changelogPageDays = <Day>(days: readonly Day[], page: number): Day[] =>
  days.slice((page - CHANGELOG_FIRST_PAGE) * CHANGELOG_DAYS_PER_PAGE, page * CHANGELOG_DAYS_PER_PAGE)

export const changelogPageOf = (dayIndex: number): number => CHANGELOG_FIRST_PAGE + Math.floor(dayIndex / CHANGELOG_DAYS_PER_PAGE)

const UTC = "UTC"

export const CHANGELOG_DATE_FORMAT = {
  DAY: { day: "numeric", month: "long", timeZone: UTC, weekday: "long", year: "numeric" },
  DAY_OF_MONTH: { day: "numeric", month: "long", timeZone: UTC, weekday: "long" },
  MONTH: { month: "long", timeZone: UTC, year: "numeric" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>

export const changelogDateName = ({
  date,
  format,
  locale,
}: {
  date: string
  format: Intl.DateTimeFormatOptions
  locale: string
}): string => {
  const name = new Intl.DateTimeFormat(locale, format).format(new Date(date))

  return `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)}`
}

const MONTH_LENGTH = "YYYY-MM".length

export const changelogMonthOf = (date: string): string => date.slice(0, MONTH_LENGTH)

export const startsChangelogMonth = (dates: readonly string[], index: number): boolean =>
  dates[index]?.slice(0, MONTH_LENGTH) !== dates[index - 1]?.slice(0, MONTH_LENGTH)
