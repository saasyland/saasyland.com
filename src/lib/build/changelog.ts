import { execFileSync } from "node:child_process"
import { readFile, readdir } from "node:fs/promises"
import { join } from "node:path"

import { FUMADOCS } from "../../integrations/fumadocs/fumadocs.constants.ts"
import { GITHUB } from "../../integrations/github/github.constants"
import { openPullRequestOf, queuedPullRequestOf } from "../../integrations/github/github.refs"
import { PROGRAMS } from "../../modules/_core/constants/programs.ts"
import { TIME } from "../../modules/_core/constants/time"
import type { Changelog } from "../../modules/_core/types/changelog.ts"
import { APP_URL } from "../../presentation/branding"
import { ROUTES } from "../../routes.ts"
import { systemExecutable } from "../programs/executables"
import { isoDate } from "../time/iso-date.ts"

const MAIN_REF = `refs/heads/${GITHUB.MAIN_BRANCH}`
const PULL_REQUEST_KEY = /^[1-9]\d*$/u

const SQUASHED_PULL_REQUEST = /\(#(?<number>[1-9]\d*)\)$/u
const RELEASE_DAY = "$<year>-$<month>-$<day>"
const LOG_FORMAT = "--format=%H%x09%ct%x09%D%x09%s"
const FIRST_PARENT = "--first-parent"
const TAG_DECORATIONS = "--decorate-refs=refs/tags/"
const LOG_FIELD_SEPARATOR = "\t"
const DECORATION_SEPARATOR = ", "
const TAG_DECORATION = /^tag: /u
const SHALLOW_REPOSITORY = "true"
const CHANGELOG_URL = `${APP_URL}${ROUTES.DOCS.PROJECT.CHANGELOG.INDEX}`
const SITE_LINK = "](/"

const keyOrder = new Intl.Collator(undefined, { numeric: true })

const git = ({ args, cwd }: { readonly args: readonly string[]; readonly cwd: string }): string =>
  execFileSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), args, {
    cwd,
    encoding: "utf8",
    maxBuffer: Number.POSITIVE_INFINITY,
  }).trim()

interface LoggedCommit {
  readonly keys: readonly string[]
  readonly releases: readonly string[]
  readonly time: number
}

interface Merge {
  readonly release: string | undefined
  readonly time: number
}

const releaseTagsOf = (decorations: string): string[] =>
  decorations
    .split(DECORATION_SEPARATOR)
    .map((decoration) => decoration.replace(TAG_DECORATION, ""))
    .filter((name) => GITHUB.RELEASE_TAG.test(name))
    .toSorted(keyOrder.compare)

const loggedCommitsOf = (log: string): LoggedCommit[] =>
  log.split("\n").map((line) => {
    const [commit = "", seconds, decorations = "", ...subject] = line.split(LOG_FIELD_SEPARATOR)
    const { number = "" } = SQUASHED_PULL_REQUEST.exec(subject.join(LOG_FIELD_SEPARATOR))?.groups ?? {}

    return {
      keys: [commit, number].filter(Boolean),
      releases: releaseTagsOf(decorations),
      time: Number(seconds),
    }
  })

const withUpcomingRelease = ({
  commits,
  upcomingRelease,
}: {
  readonly commits: readonly LoggedCommit[]
  readonly upcomingRelease: string
}): readonly LoggedCommit[] => {
  const [newest, ...earlier] = commits

  if (newest?.releases.length === 0) {
    return [{ ...newest, releases: [upcomingRelease] }, ...earlier]
  }

  return commits
}

const firstReleasesOf = (commits: readonly LoggedCommit[]): (string | undefined)[] => {
  const released = commits.slice(0, commits.findLastIndex(({ releases }) => releases.length > 0) + 1)
  const found: (string | undefined)[] = []

  for (const [index, { releases }] of released.entries()) {
    const [release = found[index - 1]] = releases
    found.push(release)
  }

  return found
}

const mergesOf = (commits: readonly LoggedCommit[]): ReadonlyMap<string, Merge> => {
  const releases = firstReleasesOf(commits)
  const merges = commits.flatMap(({ keys, time }, index) => keys.map((key): [string, Merge] => [key, { release: releases[index], time }]))

  return new Map(merges)
}

export const readMerges = ({
  cwd,
  upcomingRelease,
}: {
  readonly cwd: string
  readonly upcomingRelease?: string
}): ReadonlyMap<string, Merge> => {
  if (git({ args: ["rev-parse", "--is-shallow-repository"], cwd }) === SHALLOW_REPOSITORY) {
    throw new Error(
      `The changelog dates each entry by its release or by the commit that brought it to main, and ${cwd} is a shallow clone: run git fetch --unshallow`,
    )
  }

  const commits = loggedCommitsOf(git({ args: ["log", FIRST_PARENT, TAG_DECORATIONS, LOG_FORMAT], cwd }))

  return mergesOf(upcomingRelease ? withUpcomingRelease({ commits, upcomingRelease }) : commits)
}

const readEntries = async ({ cwd, locale }: { readonly cwd: string; readonly locale: string }): Promise<Changelog["entry"][]> => {
  const directory = join(cwd, FUMADOCS.CHANGELOG.DIRECTORY)
  const suffix = `.${locale}.mdx`
  const files = await readdir(directory)
  const localeFiles = files.filter((file) => file.endsWith(suffix))

  return Promise.all(
    localeFiles.map(async (file) => ({ key: file.slice(0, -suffix.length), source: await readFile(join(directory, file), "utf8") })),
  )
}

const dateOf = ({ release, time }: Merge): string => {
  if (release) {
    return release.replace(GITHUB.RELEASE_TAG, RELEASE_DAY)
  }

  return isoDate(time * TIME.MILLISECONDS_PER_SECOND)
}

const byKeyDescending = (first: Changelog["entry"], second: Changelog["entry"]): number => keyOrder.compare(second.key, first.key)

export const readChangelog = async ({
  cwd,
  locale,
  merges = readMerges({ cwd }),
}: {
  readonly cwd: string
  readonly locale: string
  readonly merges?: ReturnType<typeof readMerges>
}): Promise<Changelog["contents"]> => {
  const entries = await readEntries({ cwd, locale })
  const merged = entries
    .toSorted(byKeyDescending)
    .flatMap((entry) => {
      const merge = merges.get(entry.key)

      return merge ? [{ date: dateOf(merge), entry: { ...entry, release: merge.release }, time: merge.time }] : []
    })
    .toSorted((first, second) => second.time - first.time)
  const days = [...Map.groupBy(merged, ({ date }) => date)].map(([date, day]) => ({ date, entries: day.map(({ entry }) => entry) }))

  return {
    days: days.toSorted((first, second) => keyOrder.compare(second.date, first.date)),
    unreleased: entries.filter(({ key }) => !merges.has(key)).toSorted(byKeyDescending),
  }
}

export const originOf = (key: string) => (PULL_REQUEST_KEY.test(key) ? FUMADOCS.ENTRY_ORIGIN.PULL_REQUEST : FUMADOCS.ENTRY_ORIGIN.COMMIT)

export const entryItems = (source: string): string[] =>
  source
    .trim()
    .split("\n")
    .filter((line) => Boolean(line.trim()))

export const joinEntries = <Entry extends Changelog["entry"]>({
  entries,
  reference,
}: {
  readonly entries: readonly Entry[]
  readonly reference: (entry: Entry) => string
}): string => entries.flatMap((entry) => entryItems(entry.source).map((item) => `${item} ${reference(entry)}`)).join("\n")

const referenceOf = ({ key }: Changelog["entry"]): string =>
  originOf(key) === FUMADOCS.ENTRY_ORIGIN.PULL_REQUEST ? `(#${key})` : `(${key})`

export const releaseNotes = ({ changelog, tag }: { readonly changelog: Changelog["contents"]; readonly tag: string }): string => {
  const shipped = changelog.days.flatMap(({ entries }) => entries).filter(({ release }) => release === tag)

  if (shipped.length === 0) {
    return `See the [changelog](${CHANGELOG_URL}).`
  }

  return joinEntries({ entries: shipped, reference: referenceOf }).replaceAll(SITE_LINK, `](${APP_URL}/`)
}

export const pullRequestOf = (ref: string): string | undefined => openPullRequestOf(ref) ?? queuedPullRequestOf(ref)

const unreleasedProblems = ({ entries, rule }: { readonly entries: readonly Changelog["entry"][]; readonly rule: string }): string[] =>
  entries.map(
    ({ key }) =>
      `${FUMADOCS.CHANGELOG.DIRECTORY}/${key}.<locale>.mdx matches no commit on main, so the changelog would list it as unreleased; ${rule}. Delete the entry of a pull request that was closed without merging.`,
  )

export const unreleasedEntryProblems = ({
  changelog,
  run,
}: {
  readonly changelog: Changelog["contents"]
  readonly run: {
    readonly baseRef: string
    readonly ref: string
  }
}): string[] => {
  const awaited = openPullRequestOf(run.ref)
  const queued = queuedPullRequestOf(run.ref)

  if (awaited && run.baseRef === GITHUB.MAIN_BRANCH) {
    return unreleasedProblems({
      entries: changelog.unreleased.filter(({ key }) => key !== awaited),
      rule: `in pull request #${awaited}, only its own entry may wait for the merge`,
    })
  }

  if (queued) {
    return unreleasedProblems({
      entries: changelog.unreleased,
      rule: "in the merge queue, whose branch already holds the squash commit of every pull request in the group, no entry may",
    })
  }

  if (run.ref === MAIN_REF) {
    return unreleasedProblems({ entries: changelog.unreleased, rule: "on main, no entry may" })
  }

  return []
}
