import process from "node:process"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"

import { joinEntries, originOf, readChangelog, readMerges, unreleasedEntryProblems } from "../../lib/build/changelog"
import type { Changelog } from "../../modules/_core/types/changelog.ts"
import { I18N } from "../use-intl/i18n.constants.ts"
import type { I18n } from "../use-intl/i18n.types.ts"
import { changelogDateName, changelogMonthOf, changelogPageCount, changelogPageDays, startsChangelogMonth } from "./fumadocs.changelog-page"
import { FUMADOCS } from "./fumadocs.constants"
import { fumadocsZodSchemas } from "./fumadocs.zod.ts"

const nonEmptyVariables = (variables: NodeJS.ProcessEnv): Partial<NodeJS.ProcessEnv> =>
  Object.fromEntries(Object.entries(variables).filter(([, value]) => value))

const releaseProp = (release: string | undefined): string => (release ? ` release="${release}"` : "")

const entryLinks = ({ key, release }: Changelog["entry"] & Partial<Pick<Changelog["mergedEntry"], "release">>): string =>
  `<ChangelogLinks ${originOf(key)}="${key}"${releaseProp(release)} />`

const section = ({ entries, heading }: { readonly entries: readonly Changelog["entry"][]; readonly heading: string }): string[] =>
  entries.length === 0 ? [] : [`## ${heading}`, joinEntries({ entries, reference: entryLinks })]

const dayName = ({ date, locale }: { readonly date: string; readonly locale: I18n["locale"] }): string =>
  changelogDateName({ date, format: I18N.FORMATS.dateTime.calendarWeekdayLong, locale })

const daySection = ({
  dates,
  day,
  index,
  locale,
}: {
  readonly dates: readonly string[]
  readonly day: Changelog["day"]
  readonly index: number
  readonly locale: I18n["locale"]
}): string[] => {
  const sections = section({ entries: day.entries, heading: `${dayName({ date: day.date, locale })} [#${day.date}]` })

  if (startsChangelogMonth({ dates, index })) {
    return [`<span id="${changelogMonthOf(day.date)}" />`, ...sections]
  }

  return sections
}

const pager = ({ page, pages }: { readonly page: number; readonly pages: number }): string[] =>
  pages > FUMADOCS.CHANGELOG.FIRST_PAGE ? [`<ChangelogPager page={${page}} pages={${pages}} />`] : []

const pageContent = ({
  days,
  locale,
  page,
  unreleased,
}: {
  readonly days: readonly Changelog["day"][]
  readonly locale: I18n["locale"]
  readonly page: number
  readonly unreleased: readonly string[]
}): string => {
  const dates = days.map(({ date }) => date)
  const first = (page - FUMADOCS.CHANGELOG.FIRST_PAGE) * FUMADOCS.CHANGELOG.DAYS_PER_PAGE
  const sections = [
    ...unreleased,
    ...changelogPageDays({ days, page }).flatMap((day, index) => daySection({ dates, day, index: first + index, locale })),
  ]

  return [
    FUMADOCS.CHANGELOG.DAYS_ELEMENT.OPEN,
    ...sections,
    FUMADOCS.CHANGELOG.DAYS_ELEMENT.CLOSE,
    ...pager({ page, pages: changelogPageCount(days.length) }),
  ].join(FUMADOCS.CHANGELOG.SECTION_SEPARATOR)
}

const readSiteMerges = (cwd: string): ReturnType<typeof readMerges> => {
  const { RELEASE_TAG } = fumadocsZodSchemas.run.parse(nonEmptyVariables(process.env))

  return readMerges({ cwd, ...(RELEASE_TAG && { upcomingRelease: RELEASE_TAG }) })
}

export const listChangelogEntries = async ({
  cwd,
  path,
  source,
}: {
  readonly cwd: string
  readonly path: string
  readonly source: string
}): Promise<string> => {
  const element = fumadocsZodSchemas.changelogElement.safeParse(FUMADOCS.CHANGELOG.ENTRIES_ELEMENT.exec(source)?.groups).data

  if (!element) {
    return source
  }

  const { locale } = fumadocsZodSchemas.page.parse(FUMADOCS.MDX_FILE_LOCALE.exec(path)?.groups)
  const { GITHUB_BASE_REF, GITHUB_REF } = fumadocsZodSchemas.run.parse(nonEmptyVariables(process.env))
  const changelog = await readChangelog({ cwd, locale, merges: readSiteMerges(cwd) })
  const problems = unreleasedEntryProblems({ changelog, run: { baseRef: GITHUB_BASE_REF, ref: GITHUB_REF } })
  const [problem] = problems

  if (problem) {
    throw new Error(problems.join("\n"))
  }

  const content = pageContent({
    days: changelog.days,
    locale,
    page: FUMADOCS.CHANGELOG.FIRST_PAGE,
    unreleased: section({ entries: changelog.unreleased, heading: element.unreleased }),
  })

  return source.replace(FUMADOCS.CHANGELOG.ENTRIES_ELEMENT, () => content)
}

const olderPages = ({
  days,
  locale,
}: {
  readonly days: readonly Changelog["day"][]
  readonly locale: I18n["locale"]
}): Fumadocs["changelogPages"] => {
  const pages = Array.from(
    { length: changelogPageCount(days.length) - FUMADOCS.CHANGELOG.FIRST_PAGE },
    (_, index) => FUMADOCS.CHANGELOG.FIRST_PAGE + index + 1,
  )

  return {
    days: days.map(({ date }) => date),
    pages: new Map(pages.map((page) => [page, `${pageContent({ days, locale, page, unreleased: [] })}\n`])),
  }
}

export const listChangelogPages = async ({
  cwd,
  locales,
}: {
  readonly cwd: string
  readonly locales: readonly I18n["locale"][]
}): Promise<ReadonlyMap<I18n["locale"], Fumadocs["changelogPages"]>> => {
  const merges = readSiteMerges(cwd)
  const changelogs = await Promise.all(
    locales.map(async (locale) => {
      const { days } = await readChangelog({ cwd, locale, merges })

      return [locale, olderPages({ days, locale })] as const
    }),
  )

  return new Map(changelogs)
}
