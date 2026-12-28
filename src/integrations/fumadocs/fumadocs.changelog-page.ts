import { ROUTES } from "../../routes.ts"
import { formatterFor } from "../use-intl/i18n.format.ts"
import type { I18n } from "../use-intl/i18n.types.ts"
import { FUMADOCS } from "./fumadocs.constants.ts"

export const changelogPagePath = (page: number): string =>
  page > FUMADOCS.CHANGELOG.FIRST_PAGE ? `${ROUTES.DOCS.PROJECT.CHANGELOG.PAGE.BASE}/${page}` : ROUTES.DOCS.PROJECT.CHANGELOG.INDEX

export const changelogPageCount = (days: number): number =>
  Math.max(FUMADOCS.CHANGELOG.FIRST_PAGE, Math.ceil(days / FUMADOCS.CHANGELOG.DAYS_PER_PAGE))

export const changelogPageDays = <Day>({ days, page }: { readonly days: readonly Day[]; readonly page: number }): Day[] =>
  days.slice((page - FUMADOCS.CHANGELOG.FIRST_PAGE) * FUMADOCS.CHANGELOG.DAYS_PER_PAGE, page * FUMADOCS.CHANGELOG.DAYS_PER_PAGE)

export const changelogPagerPages = ({ page, pages }: { readonly page: number; readonly pages: number }): number[] =>
  Array.from({ length: pages }, (_, index) => FUMADOCS.CHANGELOG.FIRST_PAGE + index).filter(
    (shown) => shown === FUMADOCS.CHANGELOG.FIRST_PAGE || shown === pages || Math.abs(shown - page) <= FUMADOCS.CHANGELOG.NEIGHBOUR_PAGES,
  )

export const changelogPageOf = (dayIndex: number): number =>
  FUMADOCS.CHANGELOG.FIRST_PAGE + Math.floor(dayIndex / FUMADOCS.CHANGELOG.DAYS_PER_PAGE)

export const changelogDateName = ({
  date,
  format,
  locale,
}: {
  readonly date: string
  readonly format: I18n["dateFormat"]
  readonly locale: I18n["locale"]
}): string => {
  const name = formatterFor(locale).dateTime(new Date(date), format)

  return `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)}`
}

export const changelogMonthOf = (date: string): string => date.slice(0, FUMADOCS.ISO_MONTH_LENGTH)

export const startsChangelogMonth = ({ dates, index }: { readonly dates: readonly string[]; readonly index: number }): boolean =>
  dates[index]?.slice(0, FUMADOCS.ISO_MONTH_LENGTH) !== dates[index - 1]?.slice(0, FUMADOCS.ISO_MONTH_LENGTH)
