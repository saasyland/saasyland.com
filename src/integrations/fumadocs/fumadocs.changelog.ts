import process from "node:process"
import * as zod from "zod"

import { CHANGELOG_DAYS_PER_PAGE, CHANGELOG_FIRST_PAGE } from "../../data/changelog"
import {
  type Changelog,
  type ChangelogDay,
  type ChangelogEntry,
  type MergedEntry,
  joinEntries,
  originOf,
  readChangelog,
  unreleasedEntryProblems,
} from "../../lib/changelog"
import { changelogDateName, changelogMonthOf, changelogPageCount, changelogPageDays, startsChangelogMonth } from "../../lib/changelog-page"
import { RELEASE_TAG } from "../github/github.constants"
import { CHANGELOG_DATE_FORMAT } from "./fumadocs.constants"

export interface ChangelogPages {
  readonly days: readonly string[]
  readonly pages: ReadonlyMap<number, string>
}

const ENTRIES_ELEMENT = /^<ChangelogEntries unreleased="(?<unreleased>[^"]+)" \/>$/mu
const PAGE_LOCALE = /\.(?<locale>[^./]+)\.mdx$/u
const SECTION_SEPARATOR = "\n\n"
const DAYS_ELEMENT = { CLOSE: "</ChangelogDays>", OPEN: "<ChangelogDays>" } as const

const elementSchema = zod.object({ unreleased: zod.string() })
const pageSchema = zod.object({ locale: zod.string() })
const runSchema = zod.object({
  GITHUB_BASE_REF: zod.string().default(""),
  GITHUB_REF: zod.string().default(""),
  RELEASE_TAG: zod.string().regex(RELEASE_TAG).default(""),
})

const nonEmptyVariables = (variables: NodeJS.ProcessEnv): Record<string, string | undefined> =>
  Object.fromEntries(Object.entries(variables).filter(([, value]) => value !== ""))

const releaseProp = (release: string): string => (release.length > 0 ? ` release="${release}"` : "")

const entryLinks = ({ key, release = "" }: ChangelogEntry & Partial<Pick<MergedEntry, "release">>): string =>
  `<ChangelogLinks ${originOf(key)}="${key}"${releaseProp(release)} />`

const section = ({ entries, heading }: { readonly entries: readonly ChangelogEntry[]; readonly heading: string }): string[] =>
  entries.length === 0 ? [] : [`## ${heading}`, joinEntries({ entries, reference: entryLinks })]

const dayName = ({ date, locale }: { readonly date: string; readonly locale: string }): string =>
  changelogDateName({ date, format: CHANGELOG_DATE_FORMAT.DAY, locale })

const daySection = ({
  dates,
  day,
  index,
  locale,
}: {
  readonly dates: readonly string[]
  readonly day: ChangelogDay
  readonly index: number
  readonly locale: string
}): string[] => {
  const sections = section({ entries: day.entries, heading: `${dayName({ date: day.date, locale })} [#${day.date}]` })

  if (!startsChangelogMonth({ dates, index })) {
    return sections
  }

  return [`<span id="${changelogMonthOf(day.date)}" />`, ...sections]
}

const pager = ({ page, pages }: { readonly page: number; readonly pages: number }): string[] =>
  pages > CHANGELOG_FIRST_PAGE ? [`<ChangelogPager page={${String(page)}} pages={${String(pages)}} />`] : []

const pageContent = ({
  days,
  locale,
  page,
  unreleased,
}: {
  readonly days: readonly ChangelogDay[]
  readonly locale: string
  readonly page: number
  readonly unreleased: readonly string[]
}): string => {
  const dates = days.map(({ date }) => date)
  const first = (page - CHANGELOG_FIRST_PAGE) * CHANGELOG_DAYS_PER_PAGE
  const sections = [
    ...unreleased,
    ...changelogPageDays({ days, page }).flatMap((day, index) => daySection({ dates, day, index: first + index, locale })),
  ]

  return [DAYS_ELEMENT.OPEN, ...sections, DAYS_ELEMENT.CLOSE, ...pager({ page, pages: changelogPageCount(days.length) })].join(
    SECTION_SEPARATOR,
  )
}

const readSiteChangelog = ({ cwd, locale }: { readonly cwd: string; readonly locale: string }): Promise<Changelog> => {
  const { RELEASE_TAG: upcomingRelease } = runSchema.parse(nonEmptyVariables(process.env))

  return readChangelog({ cwd, locale, upcomingRelease })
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
  const element = elementSchema.safeParse(ENTRIES_ELEMENT.exec(source)?.groups)

  if (!element.success) {
    return source
  }

  const { unreleased } = element.data
  const { locale } = pageSchema.parse(PAGE_LOCALE.exec(path)?.groups)
  const { GITHUB_BASE_REF, GITHUB_REF } = runSchema.parse(nonEmptyVariables(process.env))
  const changelog = await readSiteChangelog({ cwd, locale })
  const problems = unreleasedEntryProblems({ changelog, run: { baseRef: GITHUB_BASE_REF, ref: GITHUB_REF } })

  if (problems.length > 0) {
    throw new Error(problems.join("\n"))
  }

  const content = pageContent({
    days: changelog.days,
    locale,
    page: CHANGELOG_FIRST_PAGE,
    unreleased: section({ entries: changelog.unreleased, heading: unreleased }),
  })

  return source.replace(ENTRIES_ELEMENT, () => content)
}

export const listChangelogPages = async ({ cwd, locale }: { readonly cwd: string; readonly locale: string }): Promise<ChangelogPages> => {
  const { days } = await readSiteChangelog({ cwd, locale })
  const pages = Array.from(
    { length: changelogPageCount(days.length) - CHANGELOG_FIRST_PAGE },
    (_, index) => CHANGELOG_FIRST_PAGE + index + 1,
  )

  return {
    days: days.map(({ date }) => date),
    pages: new Map(pages.map((page) => [page, `${pageContent({ days, locale, page, unreleased: [] })}\n`])),
  }
}
