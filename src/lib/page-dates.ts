import { execFileSync } from "node:child_process"
import { globSync } from "node:fs"
import process from "node:process"
import * as zod from "zod"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import type { PageHead } from "~/src/lib/page-head"
import { codeUnitOrder } from "~/src/lib/sort-order"

import { ROUTES } from "~/src/routes"

export interface PageSources {
  readonly pathname: string
  readonly sources: readonly string[]
}

export type DatedPage<TPage> = TPage & { readonly modified: string }

interface Commit {
  readonly date: string
  readonly revision: string
}

interface Candidate {
  readonly commit: Commit
  readonly file: string
  readonly older: readonly Commit[]
}

const MESSAGES = zod.record(zod.string(), zod.unknown())

const LOCALE = "{locale}"
const PATH = "{path}"
const COMMIT_SEPARATOR = "\0"
const SHALLOW_REPOSITORY = "true"
const HISTORY_RULE = "The sitemap dates every page by the last commit that changed its sources"
const PARTIAL_CLONE_FILTER = /^remote\..+\.partialclonefilter=/mu
const FRONTMATTER = /^---\n[\s\S]*?\n---\n/u
const HEAD_ONLY_FRONTMATTER = /^(?:metaDescription|metaTitle):.*\n/gmu
const HEAD_ONLY_MESSAGES = "metadata"
const MDX_FILE = ".mdx"
const MESSAGES_FILE = ".json"
const MISSING_OBJECT = " missing"
const NEWLINE = "\n"
const BLOG_POSTS = `content/blog/*.${LOCALE}.mdx`
const BLOG_MESSAGES = `messages/${LOCALE}/pages.blog.json`

const PAGE_SOURCES: readonly PageSources[] = [
  {
    pathname: ROUTES.HOME,
    sources: [
      `messages/${LOCALE}/pages.landing*.json`,
      `messages/${LOCALE}/stack.json`,
      `messages/${LOCALE}/components.custom.pricing.json`,
      `messages/${LOCALE}/feature-catalogue.json`,
      "src/data/feature-catalogue.ts",
      "src/data/license.ts",
      BLOG_POSTS,
    ],
  },
  { pathname: ROUTES.AFFILIATES, sources: [`messages/${LOCALE}/pages.legal.affiliates.json`, "src/data/affiliates.ts", "src/data/cli.ts"] },
  { pathname: ROUTES.AUTHORS, sources: [BLOG_MESSAGES, "src/data/blog.ts", BLOG_POSTS] },
  { pathname: ROUTES.BLOG.INDEX, sources: [BLOG_MESSAGES, "src/data/blog.ts", BLOG_POSTS] },
  { pathname: ROUTES.DOCS.INDEX, sources: [`content/docs${PATH}.${LOCALE}.mdx`, `content/docs${PATH}/index.${LOCALE}.mdx`] },
  { pathname: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX, sources: [`content/changelog/*.${LOCALE}.mdx`] },
  {
    pathname: ROUTES.FEATURES,
    sources: [`messages/${LOCALE}/pages.features.json`, `messages/${LOCALE}/feature-catalogue.json`, "src/data/feature-catalogue.ts"],
  },
  { pathname: ROUTES.LICENCE, sources: [`messages/${LOCALE}/pages.legal.licence.json`] },
  {
    pathname: ROUTES.OPEN_SOURCE,
    sources: [`messages/${LOCALE}/pages.open-source.json`, "src/presentation/components/custom/product-pages/clone-or-generate.tsx"],
  },
  {
    pathname: ROUTES.PRIVACY,
    sources: [`messages/${LOCALE}/pages.legal.privacy.json`, "src/data/affiliates.ts", "src/modules/_core/constants/sidebar.ts"],
  },
  { pathname: ROUTES.REFUNDS, sources: [`messages/${LOCALE}/pages.legal.refunds.json`] },
  {
    pathname: ROUTES.TANSTACK_START,
    sources: [
      `messages/${LOCALE}/pages.tanstack-start.json`,
      `messages/${LOCALE}/stack.repository-facts.json`,
      "src/data/cli.ts",
      "src/data/compared-kits.ts",
      "src/presentation/components/custom/product-pages/{generated-tree,kit-comparison}.tsx",
    ],
  },
  { pathname: ROUTES.TERMS, sources: [`messages/${LOCALE}/pages.legal.terms.json`] },
  { pathname: ROUTES.WITHDRAWAL, sources: [`messages/${LOCALE}/pages.withdrawal.json`, "src/data/refunds.ts"] },
]

const git = ({ args, cwd }: { readonly args: readonly string[]; readonly cwd: string }): string =>
  execFileSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
    maxBuffer: Number.POSITIVE_INFINITY,
  }).trim()

const assertHistory = (cwd: string): void => {
  if (git({ args: ["rev-parse", "--is-shallow-repository"], cwd }) === SHALLOW_REPOSITORY) {
    throw new Error(`${HISTORY_RULE}, and ${cwd} is a shallow clone: run git fetch --unshallow`)
  }

  if (PARTIAL_CLONE_FILTER.test(git({ args: ["config", "--list"], cwd }))) {
    throw new Error(
      `${HISTORY_RULE}, and ${cwd} is a partial clone without the files of its history: clone the whole history without --filter`,
    )
  }
}

const readHistory = (cwd: string): ReadonlyMap<string, readonly Commit[]> => {
  const history = new Map<string, Commit[]>()
  const log = git({ args: ["-c", "core.quotePath=false", "log", "--no-renames", "--name-only", "--format=%x00%ct%n%H"], cwd })

  for (const entry of log.split(COMMIT_SEPARATOR).slice(1)) {
    const [seconds, revision, ...files] = entry.split(NEWLINE)
    const commit = { date: new Date(Number(seconds) * MILLISECONDS_PER_SECOND).toISOString(), revision: String(revision) }

    for (const file of files.filter((name) => name.length > 0)) {
      history.set(file, [...(history.get(file) ?? []), commit])
    }
  }

  return history
}

const shownMessages = (source: string): string => {
  try {
    const messages = MESSAGES.parse(JSON.parse(source))

    return JSON.stringify(Object.entries(messages).filter(([key]) => key !== HEAD_ONLY_MESSAGES))
  } catch {
    return source
  }
}

const shownContent = ({ file, source }: { readonly file: string; readonly source: string }): string => {
  if (file.endsWith(MDX_FILE)) {
    return source.replace(FRONTMATTER, (frontmatter) => frontmatter.replaceAll(HEAD_ONLY_FRONTMATTER, ""))
  }

  if (file.endsWith(MESSAGES_FILE)) {
    return shownMessages(source)
  }

  return source
}

const committedVersion = ({ commit, file }: Candidate): string => `${commit.revision}:${file}`

const previousVersion = ({ commit, file }: Candidate): string => `${commit.revision}^:${file}`

const readShownVersions = ({
  cwd,
  versions,
}: {
  readonly cwd: string
  readonly versions: readonly { readonly file: string; readonly version: string }[]
}): ReadonlyMap<string, string> => {
  const output = execFileSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), ["cat-file", "--batch"], {
    cwd,
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
    input: versions.map(({ version }) => version).join(NEWLINE),
    maxBuffer: Number.POSITIVE_INFINITY,
  })
  const shown = new Map<string, string>()
  let offset = 0

  for (const { file, version } of versions) {
    const headerEnd = output.indexOf(NEWLINE, offset)
    const header = output.subarray(offset, headerEnd).toString("utf8")
    offset = headerEnd + NEWLINE.length

    if (!header.endsWith(MISSING_OBJECT)) {
      const size = Number(header.slice(header.lastIndexOf(" ") + 1))
      shown.set(version, shownContent({ file, source: output.subarray(offset, offset + size).toString("utf8") }))
      offset += size + NEWLINE.length
    }
  }

  return shown
}

const toCandidates = ({ file, options: [commit, ...older] }: { readonly file: string; readonly options: readonly Commit[] }): Candidate[] =>
  commit ? [{ commit, file, older }] : []

const dateCandidates = ({ candidates, cwd }: { readonly candidates: readonly Candidate[]; readonly cwd: string }): [string, string][] => {
  if (candidates.length === 0) {
    return []
  }

  const compared = candidates.filter(({ older }) => older.length > 0)
  const shown = readShownVersions({
    cwd,
    versions: compared.flatMap((candidate) => [
      { file: candidate.file, version: committedVersion(candidate) },
      { file: candidate.file, version: previousVersion(candidate) },
    ]),
  })
  const changesWhatIsShown = (candidate: Candidate): boolean =>
    candidate.older.length === 0 || shown.get(committedVersion(candidate)) !== shown.get(previousVersion(candidate))

  return [
    ...candidates.filter((candidate) => changesWhatIsShown(candidate)).map(({ commit, file }): [string, string] => [file, commit.date]),
    ...dateCandidates({
      candidates: candidates
        .filter((candidate) => !changesWhatIsShown(candidate))
        .flatMap(({ file, older }) => toCandidates({ file, options: older })),
      cwd,
    }),
  ]
}

export const readCommitDates = ({
  cwd,
  files,
}: {
  readonly cwd: string
  readonly files: readonly string[]
}): ReadonlyMap<string, string> => {
  assertHistory(cwd)

  const history = readHistory(cwd)

  return new Map(dateCandidates({ candidates: files.flatMap((file) => toCandidates({ file, options: history.get(file) ?? [] })), cwd }))
}

const covers = ({ pathname, route }: { readonly pathname: string; readonly route: string }): boolean =>
  pathname === route || pathname.startsWith(`${route}/`)

export const sourcesOf = ({
  cwd,
  locale,
  pathname,
}: {
  readonly cwd: string
  readonly locale: SupportedLocale
  readonly pathname: string
}): string[] =>
  PAGE_SOURCES.filter((page) => covers({ pathname, route: page.pathname }))
    .flatMap((page) =>
      page.sources.flatMap((source) =>
        globSync(source.replaceAll(LOCALE, locale).replace(PATH, pathname.slice(page.pathname.length)), { cwd }),
      ),
    )
    .toSorted(codeUnitOrder)

const sourceDate = ({
  dates,
  page,
  sources,
}: {
  readonly dates: ReadonlyMap<string, string>
  readonly page: string
  readonly sources: readonly string[]
}): string => {
  if (sources.length === 0) {
    throw new Error(`${page} has no sources in PAGE_SOURCES (src/lib/page-dates.ts), so the sitemap cannot date it`)
  }

  const committed = sources.flatMap((source) => dates.get(source) ?? [])
  const uncommitted = sources.filter((source) => !dates.has(source))

  if (uncommitted.length > 0) {
    throw new Error(`${page} is built from ${uncommitted.join(", ")}, which no commit has changed: commit it before building`)
  }

  let latest = ""

  for (const date of committed) {
    latest = codeUnitOrder(date, latest) > 0 ? date : latest
  }

  return latest
}

export interface PageLocation {
  readonly label: string
  readonly locale: SupportedLocale
  readonly pathname: string
}

export const pageDates = ({
  cwd,
  pages,
}: {
  readonly cwd: string
  readonly pages: readonly PageLocation[]
}): ((page: PageLocation) => string) => {
  const sourcesOfPage = ({ locale, pathname }: PageLocation): string[] => sourcesOf({ cwd, locale, pathname })
  const dates = readCommitDates({ cwd, files: [...new Set(pages.flatMap((page) => sourcesOfPage(page)))] })

  return (page) => sourceDate({ dates, page: page.label, sources: sourcesOfPage(page) })
}

export const datePages = <TPage extends Pick<PageHead, "canonical" | "lang" | "modified">>({
  cwd,
  pages,
}: {
  readonly cwd: string
  readonly pages: readonly TPage[]
}): DatedPage<TPage>[] => {
  const locationOf = ({ canonical, lang }: TPage): PageLocation => ({
    label: canonical,
    locale: lang,
    pathname: deLocalizePathname(new URL(canonical).pathname),
  })
  const dateOf = pageDates({ cwd, pages: pages.map((page) => locationOf(page)) })

  return pages.map((page) => ({ ...page, modified: page.modified ?? dateOf(locationOf(page)) }))
}
