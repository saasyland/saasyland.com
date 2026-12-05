import { execFileSync } from "node:child_process"
import { globSync } from "node:fs"
import process from "node:process"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { MILLISECONDS_PER_SECOND } from "~/src/lib/duration"
import type { PageHead } from "~/src/lib/page-head"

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
const HISTORY_RULE = "The sitemap dates every page by the last commit that changed its sources"
const TREE_FILTER = /^remote\..+\.partialclonefilter=tree:/mu
const BLOG_POSTS = `content/blog/*.${LOCALE}.mdx`
const BLOG_MESSAGES = `messages/${LOCALE}/pages.blog.json`

export const PAGE_SOURCES: readonly PageSources[] = [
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
  { pathname: ROUTES.DOCS.PROJECT.CHANGELOG, sources: [`content/changelog/*.${LOCALE}.mdx`] },
  {
    pathname: ROUTES.FEATURES,
    sources: [`messages/${LOCALE}/pages.features.json`, `messages/${LOCALE}/feature-catalogue.json`, "src/data/feature-catalogue.ts"],
  },
  { pathname: ROUTES.LICENCE, sources: [`messages/${LOCALE}/pages.legal.licence.json`] },
  {
    pathname: ROUTES.OPEN_SOURCE,
    sources: [`messages/${LOCALE}/pages.open-source.json`, "src/presentation/components/custom/product-pages/clone-or-generate.tsx"],
  },
  { pathname: ROUTES.PRIVACY, sources: [`messages/${LOCALE}/pages.legal.privacy.json`, "src/data/affiliates.ts", "src/data/sidebar.ts"] },
  { pathname: ROUTES.REFUNDS, sources: [`messages/${LOCALE}/pages.legal.refunds.json`] },
  {
    pathname: ROUTES.TANSTACK_START,
    sources: [
      `messages/${LOCALE}/pages.tanstack-start.json`,
      `messages/${LOCALE}/stack.repository-facts.json`,
      "src/data/cli.ts",
      "src/presentation/components/custom/product-pages/{generated-tree,kit-comparison}.tsx",
    ],
  },
  { pathname: ROUTES.TERMS, sources: [`messages/${LOCALE}/pages.legal.terms.json`] },
  { pathname: ROUTES.WITHDRAWAL, sources: [`messages/${LOCALE}/pages.withdrawal.json`, "src/data/refunds.ts"] },
]

const git = (cwd: string, args: readonly string[]): string =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
    maxBuffer: Number.POSITIVE_INFINITY,
  }).trim()

const assertHistory = (cwd: string): void => {
  if (git(cwd, ["rev-parse", "--is-shallow-repository"]) === SHALLOW_REPOSITORY) {
    throw new Error(`${HISTORY_RULE}, and ${cwd} is a shallow clone: run git fetch --unshallow`)
  }

  if (TREE_FILTER.test(git(cwd, ["config", "--list"]))) {
    throw new Error(`${HISTORY_RULE}, and ${cwd} is a clone without the trees of its history: clone the whole history without --filter`)
  }
}

export const readCommitDates = (cwd: string): ReadonlyMap<string, string> => {
  assertHistory(cwd)

  const dates = new Map<string, string>()
  const log = git(cwd, ["-c", "core.quotePath=false", "log", "--no-renames", "--name-only", "--format=%x00%ct"])

  for (const commit of log.split(COMMIT_SEPARATOR).slice(1)) {
    const [seconds, ...files] = commit.split("\n")
    const date = new Date(Number(seconds) * MILLISECONDS_PER_SECOND).toISOString()

    for (const file of files.filter((name) => name.length > 0 && !dates.has(name))) {
      dates.set(file, date)
    }
  }

  return dates
}

const covers = (route: string, pathname: string): boolean => pathname === route || pathname.startsWith(`${route}/`)

export const sourcesOf = ({ cwd, locale, pathname }: { cwd: string; locale: SupportedLocale; pathname: string }): string[] =>
  PAGE_SOURCES.filter((page) => covers(page.pathname, pathname))
    .flatMap(({ pathname: route, sources }) =>
      sources.flatMap((source) => globSync(source.replaceAll(LOCALE, locale).replace(PATH, pathname.slice(route.length)), { cwd })),
    )
    .toSorted()

const sourceDate = ({ dates, page, sources }: { dates: ReadonlyMap<string, string>; page: string; sources: readonly string[] }): string => {
  const committed = sources.flatMap((source) => {
    const date = dates.get(source)

    return date === undefined ? [] : [date]
  })

  if (committed.length < sources.length) {
    const uncommitted = sources.filter((source) => !dates.has(source))

    throw new Error(`${page} is built from ${uncommitted.join(", ")}, which no commit has changed: commit it before building`)
  }

  const [first, ...rest] = committed

  if (first === undefined) {
    throw new Error(`${page} has no sources in PAGE_SOURCES (src/lib/page-dates.ts), so the sitemap cannot date it`)
  }

  return rest.reduce((latest, date) => (date > latest ? date : latest), first)
}

export const datePages = <TPage extends Pick<PageHead, "canonical" | "lang" | "modified">>({
  cwd,
  pages,
}: {
  cwd: string
  pages: readonly TPage[]
}): DatedPage<TPage>[] => {
  const dates = readCommitDates(cwd)

  return pages.map((page) => {
    const { canonical, lang, modified } = page

    if (modified !== undefined) {
      return { ...page, modified }
    }

    const pathname = deLocalizePathname(new URL(canonical).pathname)
    const sources = sourcesOf({ cwd, locale: lang, pathname })

    return { ...page, modified: sourceDate({ dates, page: canonical, sources }) }
  })
}
