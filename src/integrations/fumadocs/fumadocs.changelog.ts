import type { Plugin } from "fumadocs-mdx"
import process from "node:process"
import * as zod from "zod"

import { CHANGELOG_FIRST_PAGE } from "../../data/changelog"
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
import { changelogPageCount, changelogPageDays } from "../../lib/changelog-page"
import { RELEASE_TAG } from "../../lib/release"

export interface ChangelogPages {
  readonly days: readonly string[]
  readonly pages: ReadonlyMap<number, string>
}

interface CompiledDocument {
  readonly cwd: string
  readonly path: string
  readonly toString: () => string
  value: string | Uint8Array
}

const ENTRIES_ELEMENT = /^<ChangelogEntries unreleased="(?<unreleased>[^"]+)" \/>$/mu
const PAGE_LOCALE = /\.(?<locale>[^./]+)\.mdx$/u
const SECTION_SEPARATOR = "\n\n"
const UTC = "UTC"
const DAY_NAME = { day: "numeric", month: "long", timeZone: UTC, weekday: "long", year: "numeric" } as const
const DAYS_ELEMENT = { CLOSE: "</ChangelogDays>", OPEN: "<ChangelogDays>" } as const

const elementSchema = zod.object({ unreleased: zod.string() })
const pageSchema = zod.object({ locale: zod.string() })
const runSchema = zod.object({
  GITHUB_BASE_REF: zod.string().default(""),
  GITHUB_REF: zod.string().default(""),
  RELEASE_TAG: zod.string().regex(RELEASE_TAG).optional(),
})

const nonEmptyVariables = (variables: NodeJS.ProcessEnv): Record<string, string | undefined> =>
  Object.fromEntries(Object.entries(variables).filter(([, value]) => value !== ""))

const releaseProp = (release: string | undefined): string => (release === undefined ? "" : ` release="${release}"`)

const entryLinks = ({ key, release }: ChangelogEntry & Partial<Pick<MergedEntry, "release">>): string =>
  `<ChangelogLinks ${originOf(key)}="${key}"${releaseProp(release)} />`

const section = (heading: string, entries: readonly ChangelogEntry[]): string[] =>
  entries.length === 0 ? [] : [`## ${heading}`, joinEntries(entries, entryLinks)]

const capitalized = (text: string, locale: string): string => `${text.charAt(0).toLocaleUpperCase(locale)}${text.slice(1)}`

const dayName = (date: string, locale: string): string =>
  capitalized(new Intl.DateTimeFormat(locale, DAY_NAME).format(new Date(date)), locale)

const daySection = ({ date, entries }: ChangelogDay, locale: string): string[] => section(`${dayName(date, locale)} [#${date}]`, entries)

const pager = ({ page, pages }: { page: number; pages: number }): string[] =>
  pages > CHANGELOG_FIRST_PAGE ? [`<ChangelogPager page={${String(page)}} pages={${String(pages)}} />`] : []

const pageContent = ({
  days,
  locale,
  page,
  unreleased,
}: {
  days: readonly ChangelogDay[]
  locale: string
  page: number
  unreleased: readonly string[]
}): string => {
  const sections = [...unreleased, ...changelogPageDays(days, page).flatMap((day) => daySection(day, locale))]

  return [DAYS_ELEMENT.OPEN, ...sections, DAYS_ELEMENT.CLOSE, ...pager({ page, pages: changelogPageCount(days.length) })].join(
    SECTION_SEPARATOR,
  )
}

const readSiteChangelog = ({ cwd, locale }: { cwd: string; locale: string }): Promise<Changelog> => {
  const { RELEASE_TAG: upcomingRelease } = runSchema.parse(nonEmptyVariables(process.env))

  return readChangelog({ cwd, locale, upcomingRelease })
}

export const listChangelogEntries = async ({ cwd, path, source }: { cwd: string; path: string; source: string }): Promise<string> => {
  const element = ENTRIES_ELEMENT.exec(source)

  if (element === null) {
    return source
  }

  const { unreleased } = elementSchema.parse(element.groups)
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
    unreleased: section(unreleased, changelog.unreleased),
  })

  return source.replace(element[0], () => content)
}

export const listChangelogPages = async ({ cwd, locale }: { cwd: string; locale: string }): Promise<ChangelogPages> => {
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

export const addChangelogEntries = async (file: CompiledDocument): Promise<void> => {
  file.value = await listChangelogEntries({ cwd: file.cwd, path: file.path, source: file.toString() })
}

export const changelogEntries = {
  doc: { vfile: addChangelogEntries },
  name: "saasyland:changelog-entries",
} satisfies Plugin
