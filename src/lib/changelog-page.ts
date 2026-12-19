import { CHANGELOG_DAYS_PER_PAGE, CHANGELOG_FIRST_PAGE } from "../data/changelog"
import { ROUTES } from "../routes.ts"

const NEIGHBOUR_PAGES = 1

export const changelogPagePath = (page: number): string =>
  page > CHANGELOG_FIRST_PAGE ? `${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/${String(page)}` : ROUTES.DOCS.PROJECT.CHANGELOG.INDEX

export const changelogPageCount = (days: number): number => Math.max(CHANGELOG_FIRST_PAGE, Math.ceil(days / CHANGELOG_DAYS_PER_PAGE))

export const changelogPageDays = <Day>({ days, page }: { readonly days: readonly Day[]; readonly page: number }): Day[] =>
  days.slice((page - CHANGELOG_FIRST_PAGE) * CHANGELOG_DAYS_PER_PAGE, page * CHANGELOG_DAYS_PER_PAGE)

export const changelogPagerPages = ({ page, pages }: { readonly page: number; readonly pages: number }): number[] =>
  Array.from({ length: pages }, (_, index) => CHANGELOG_FIRST_PAGE + index).filter(
    (shown) => shown === CHANGELOG_FIRST_PAGE || shown === pages || Math.abs(shown - page) <= NEIGHBOUR_PAGES,
  )

export const changelogPageOf = (dayIndex: number): number => CHANGELOG_FIRST_PAGE + Math.floor(dayIndex / CHANGELOG_DAYS_PER_PAGE)

export const changelogDateName = ({
  date,
  format,
  locale,
}: {
  readonly date: string
  readonly format: Intl.DateTimeFormatOptions
  readonly locale: string
}): string => {
  const name = new Intl.DateTimeFormat(locale, format).format(new Date(date))

  return `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)}`
}

const MONTH_LENGTH = "YYYY-MM".length

export const changelogMonthOf = (date: string): string => date.slice(0, MONTH_LENGTH)

export const startsChangelogMonth = ({ dates, index }: { readonly dates: readonly string[]; readonly index: number }): boolean =>
  dates[index]?.slice(0, MONTH_LENGTH) !== dates[index - 1]?.slice(0, MONTH_LENGTH)
