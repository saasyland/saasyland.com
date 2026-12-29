import { globSync } from "node:fs"
import process from "node:process"

import { deLocalizePathname, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { TIME } from "~/src/modules/_core/constants/time"
import type { Seo } from "~/src/modules/_core/types/seo"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { isUnderPath } from "~/src/lib/navigation/under-path"
import { runProcess, systemExecutable } from "~/src/lib/programs/executables"

import { ROUTES } from "~/src/routes"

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

const PAGE_SOURCES: readonly {
  readonly pathname: string
  readonly sources: readonly string[]
}[] = [
  {
    pathname: ROUTES.HOME,
    sources: [
      `messages/${LOCALE}/pages.landing*.json`,
      `messages/${LOCALE}/stack.json`,
      `messages/${LOCALE}/components.custom.pricing.json`,
      `messages/${LOCALE}/feature-catalogue.json`,
      "src/modules/_core/constants/feature-catalogue.ts",
      "src/modules/_core/constants/pricing.ts",
      BLOG_POSTS,
    ],
  },
  {
    pathname: ROUTES.AFFILIATES,
    sources: [
      `messages/${LOCALE}/pages.legal.affiliates.json`,
      "src/integrations/affonso/affonso.constants.ts",
      "src/modules/_core/constants/cli.ts",
    ],
  },
  { pathname: ROUTES.AUTHORS.BASE, sources: [BLOG_MESSAGES, "src/modules/_core/constants/blog.ts", BLOG_POSTS] },
  { pathname: ROUTES.BLOG.INDEX, sources: [BLOG_MESSAGES, "src/modules/_core/constants/blog.ts", BLOG_POSTS] },
  { pathname: ROUTES.DOCS.INDEX, sources: [`content/docs${PATH}.${LOCALE}.mdx`, `content/docs${PATH}/index.${LOCALE}.mdx`] },
  { pathname: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX, sources: [`content/changelog/*.${LOCALE}.mdx`] },
  {
    pathname: ROUTES.FEATURES,
    sources: [
      `messages/${LOCALE}/pages.features.json`,
      `messages/${LOCALE}/feature-catalogue.json`,
      "src/modules/_core/constants/feature-catalogue.ts",
    ],
  },
  { pathname: ROUTES.LICENCE, sources: [`messages/${LOCALE}/pages.legal.licence.json`] },
  {
    pathname: ROUTES.OPEN_SOURCE,
    sources: [`messages/${LOCALE}/pages.open-source.json`, "src/presentation/components/custom/product-pages/clone-or-generate.tsx"],
  },
  {
    pathname: ROUTES.PRIVACY,
    sources: [
      `messages/${LOCALE}/pages.legal.privacy.json`,
      "src/integrations/affonso/affonso.constants.ts",
      "src/modules/_core/constants/sidebar.ts",
    ],
  },
  { pathname: ROUTES.REFUNDS, sources: [`messages/${LOCALE}/pages.legal.refunds.json`] },
  {
    pathname: ROUTES.TANSTACK_START,
    sources: [
      `messages/${LOCALE}/pages.tanstack-start.json`,
      `messages/${LOCALE}/stack.repository-facts.json`,
      "src/modules/_core/constants/cli.ts",
      "src/modules/_core/constants/compared-kits.ts",
      "src/presentation/components/custom/product-pages/{generated-tree,kit-comparison}.tsx",
    ],
  },
  { pathname: ROUTES.TERMS, sources: [`messages/${LOCALE}/pages.legal.terms.json`] },
  { pathname: ROUTES.WITHDRAWAL, sources: [`messages/${LOCALE}/pages.withdrawal.json`, "src/modules/withdrawal/withdrawal.constants.ts"] },
]

const git = async ({ args, cwd }: { readonly args: readonly string[]; readonly cwd: string }): Promise<string> => {
  const { status, stdout } = await runProcess({
    args,
    command: systemExecutable({ name: PROGRAMS.SYSTEM.GIT }),
    cwd,
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
    stdout: PROGRAMS.OUTPUT.CAPTURE,
  })

  if (status === PROGRAMS.EXIT_CODE.SUCCESS) {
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
        Number(seconds) * TIME.MILLISECONDS_PER_SECOND,
      ])
    }),
  )
}

export const sourcesOf = ({
  cwd,
  locale,
  pathname,
}: {
  readonly cwd: string
  readonly locale: I18n["locale"]
  readonly pathname: string
}): string[] =>
  PAGE_SOURCES.filter((page) => isUnderPath({ parent: page.pathname, path: pathname }))
    .flatMap((page) =>
      page.sources.flatMap((source) =>
        globSync(source.replaceAll(LOCALE, locale).replace(PATH, pathname.slice(page.pathname.length)), { cwd }),
      ),
    )
    .toSorted(codeUnitOrder)

export const pageDates = async (cwd: string): Promise<Seo["pageDates"]> => {
  const times = await readCommitTimes(cwd)

  return {
    dateOf: ({ locale, pathname }) => {
      const page = localizePathname({ locale, pathname })

      const sources = sourcesOf({ cwd, locale, pathname })
      if (sources.length === 0) {
        throw new Error(`${page} has no sources in PAGE_SOURCES (src/lib/build/page-dates.ts), so the sitemap cannot date it`)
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

export const datePages = async <TPage extends Pick<Seo["builtHead"], "canonical" | "lang" | "modified">>({
  cwd,
  pages,
}: {
  readonly cwd: string
  readonly pages: readonly TPage[]
}): Promise<(TPage & { readonly modified: string })[]> => {
  const { dateOf } = await pageDates(cwd)

  return pages.map((page) => ({
    ...page,
    modified: page.modified ?? dateOf({ locale: page.lang, pathname: deLocalizePathname(new URL(page.canonical).pathname) }),
  }))
}
