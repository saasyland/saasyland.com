import type { Plugin } from "fumadocs-mdx"
import process from "node:process"
import * as zod from "zod"

import {
  type Changelog,
  type ChangelogDay,
  type ChangelogEntry,
  type MergedEntry,
  joinEntries,
  latestDays,
  originOf,
  readChangelog,
  unreleasedEntryProblems,
} from "../../lib/changelog"
import { changelogDayPath } from "../../lib/changelog-day"
import { RELEASE_TAG } from "../../lib/release"

interface CompiledDocument {
  readonly cwd: string
  readonly path: string
  readonly toString: () => string
  value: string | Uint8Array
}

const ENTRIES_ELEMENT = /^<ChangelogEntries unreleased="(?<unreleased>[^"]+)" latest="(?<latest>[^"]+)" days="(?<days>[^"]+)" \/>$/mu
const PAGE_LOCALE = /\.(?<locale>[^./]+)\.mdx$/u
const SECTION_SEPARATOR = "\n\n"
const MONTH_LENGTH = "YYYY-MM".length
const UTC = "UTC"

const elementSchema = zod.object({ days: zod.string(), latest: zod.string(), unreleased: zod.string() })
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
  capitalized(
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: UTC, weekday: "long" }).format(new Date(date)),
    locale,
  )

const dayLinks = ({ days, locale }: { days: readonly ChangelogDay[]; locale: string }): string[] => {
  const month = new Intl.DateTimeFormat(locale, { month: "long", timeZone: UTC, year: "numeric" })

  return [...Map.groupBy(days, ({ date }) => date.slice(0, MONTH_LENGTH))].flatMap(([key, group]) => [
    `### ${capitalized(month.format(new Date(key)), locale)}`,
    group.map(({ date }) => `- [${dayName(date, locale)}](${changelogDayPath(date)})`).join("\n"),
  ])
}

const daySections = ({
  days,
  headings,
  locale,
}: {
  days: readonly ChangelogDay[]
  headings: { days: string; latest: string }
  locale: string
}): string[] => {
  if (days.length === 0) {
    return []
  }

  return [
    `## ${headings.latest}`,
    ...latestDays(days).flatMap(({ date, entries }) => [`### ${dayName(date, locale)}`, joinEntries(entries, entryLinks)]),
    `## ${headings.days}`,
    ...dayLinks({ days, locale }),
  ]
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

  const { days, latest, unreleased } = elementSchema.parse(element.groups)
  const { locale } = pageSchema.parse(PAGE_LOCALE.exec(path)?.groups)
  const { GITHUB_BASE_REF, GITHUB_REF } = runSchema.parse(nonEmptyVariables(process.env))
  const changelog = await readSiteChangelog({ cwd, locale })
  const problems = unreleasedEntryProblems({ changelog, run: { baseRef: GITHUB_BASE_REF, ref: GITHUB_REF } })

  if (problems.length > 0) {
    throw new Error(problems.join("\n"))
  }

  const sections = [
    ...section(unreleased, changelog.unreleased),
    ...daySections({ days: changelog.days, headings: { days, latest }, locale }),
  ]

  return source.replace(element[0], () => sections.join(SECTION_SEPARATOR))
}

export const listChangelogDays = async ({ cwd, locale }: { cwd: string; locale: string }): Promise<ReadonlyMap<string, string>> => {
  const { days } = await readSiteChangelog({ cwd, locale })

  return new Map(days.map(({ date, entries }) => [date, `${joinEntries(entries, entryLinks)}\n`]))
}

export const addChangelogEntries = async (file: CompiledDocument): Promise<void> => {
  file.value = await listChangelogEntries({ cwd: file.cwd, path: file.path, source: file.toString() })
}

export const changelogEntries = {
  doc: { vfile: addChangelogEntries },
  name: "saasyland:changelog-entries",
} satisfies Plugin
