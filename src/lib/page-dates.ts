import { globSync } from "node:fs"
import process from "node:process"

import { PROCESS_OUTPUT, SUCCESS_EXIT_CODE, SYSTEM_EXECUTABLE, runProcess, systemExecutable } from "~/src/platform/executables"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import type { PageHead } from "~/src/lib/page-head"
import { codeUnitOrder } from "~/src/lib/sort-order"

import { ROUTES } from "~/src/routes"

export interface PageSources {
  readonly pathname: string
  readonly sources: readonly string[]
}

export type DatedPage<TPage> = TPage & { readonly modified: string }

const LOCALE = "{locale}"
const PATH = "{path}"
const COMMIT_SEPARATOR = "\0"
const SHALLOW_REPOSITORY = "true"
const NEWLINE = "\n"
const COLUMN_SEPARATOR = "\t"
const SEARCH_SNIPPET_LINE = "^meta(Title|Description): "

const COMMITS_WITH_CHANGED_FILES = [
  "-c",
  "core.quotePath=false",
  "log",
  "--no-renames",
  "--numstat",
  `--ignore-matching-lines=${SEARCH_SNIPPET_LINE}`,
  "--format=%x00%ct",
]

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

const git = async ({ args, cwd }: { readonly args: readonly string[]; readonly cwd: string }): Promise<string> => {
  const { status, stdout } = await runProcess({
    args,
    command: systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }),
    cwd,
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
    stdout: PROCESS_OUTPUT.CAPTURE,
  })

  if (status === SUCCESS_EXIT_CODE) {
    return stdout.trim()
  }

  throw new Error(`Git cannot read the whole history of ${cwd}, which dates every page: clone it without --filter`)
}

const readCommitTimes = async (cwd: string): Promise<ReadonlyMap<string, number>> => {
  const shallow = await git({ args: ["rev-parse", "--is-shallow-repository"], cwd })
  if (shallow === SHALLOW_REPOSITORY) {
    throw new Error(`${cwd} is a shallow clone without the history that dates every page: run git fetch --unshallow`)
  }

  const log = await git({ args: COMMITS_WITH_CHANGED_FILES, cwd })
  const oldestFirst = log.split(COMMIT_SEPARATOR).slice(1).toReversed()

  return new Map(
    oldestFirst.flatMap((commit) => {
      const [seconds, ...changes] = commit.split(NEWLINE)

      return changes.map((change): [string, number] => [
        change.slice(change.lastIndexOf(COLUMN_SEPARATOR) + 1),
        Number(seconds) * MILLISECONDS_PER_SECOND,
      ])
    }),
  )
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

interface PageLocation {
  readonly locale: SupportedLocale
  readonly pathname: string
}

export interface PageDates {
  readonly dateOf: (page: PageLocation) => string
}

export const pageDates = async (cwd: string): Promise<PageDates> => {
  const times = await readCommitTimes(cwd)

  return {
    dateOf: ({ locale, pathname }) => {
      const page = localizePathname({ locale, pathname })

      const sources = sourcesOf({ cwd, locale, pathname })
      if (sources.length === 0) {
        throw new Error(`${page} has no sources in PAGE_SOURCES (src/lib/page-dates.ts), so the sitemap cannot date it`)
      }

      const committed = sources.flatMap((source) => times.get(source) ?? [])
      if (committed.length < sources.length) {
        const uncommitted = sources.filter((source) => !times.has(source))

        throw new Error(`${page} is built from ${uncommitted.join(", ")}, which no commit has changed: commit it before building`)
      }

      return new Date(Math.max(...committed)).toISOString()
    },
  }
}

export const datePages = async <TPage extends Pick<PageHead, "canonical" | "lang" | "modified">>({
  cwd,
  pages,
}: {
  readonly cwd: string
  readonly pages: readonly TPage[]
}): Promise<DatedPage<TPage>[]> => {
  const { dateOf } = await pageDates(cwd)

  return pages.map((page) => ({
    ...page,
    modified: page.modified ?? dateOf({ locale: page.lang, pathname: deLocalizePathname(new URL(page.canonical).pathname) }),
  }))
}
