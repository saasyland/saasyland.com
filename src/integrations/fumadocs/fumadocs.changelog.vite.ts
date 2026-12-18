import { globSync } from "node:fs"
import { join, relative } from "node:path"
import type { Plugin } from "vite-plus"

import { toScriptJson } from "../../lib/script-json.ts"
import { type ChangelogPages, listChangelogEntries, listChangelogPages } from "./fumadocs.changelog.ts"
import { CHANGELOG_DIRECTORY } from "./fumadocs.constants.ts"

const MODULE_ID = "virtual:changelog-pages"
const MODULE_IDS = /^virtual:changelog-pages(?:\/|$)/u
const RESOLVED_MODULE_IDS = /^\0virtual:changelog-pages(?:\/|$)/u
const RESOLVED = "\0"
export const PAGE_MODULE = new RegExp(`^${MODULE_ID}/(?<path>(?<locale>[\\w-]+)/(?<page>\\d+)\\.mdx)$`, "u")
const CHANGELOG_PAGES = "content/docs/project/changelog.*.mdx"
const CHANGELOG_PAGE_FILE = /\/content\/docs\/project\/changelog\.[\w-]+\.mdx$/u
const PAGE_LOCALE = /\.(?<locale>[\w-]+)\.mdx$/u

type Pages = ReadonlyMap<string, ChangelogPages>

const localesOf = (root: string): string[] =>
  globSync(CHANGELOG_PAGES, { cwd: root }).flatMap((page) => {
    const locale = PAGE_LOCALE.exec(page)?.groups?.["locale"]

    return locale === undefined ? [] : [locale]
  })

const pageModuleId = (path: string): string => `${MODULE_ID}/${path}`

const lazyImportEntry = ({ key, moduleId }: { readonly key: string; readonly moduleId: string }): string =>
  `${toScriptJson(key)}: () => import(${toScriptJson(moduleId)})`

const pagesModule = (pages: Pages): string => {
  const paths = [...pages].flatMap(([locale, { pages: sources }]) => [...sources.keys()].map((page) => `${locale}/${String(page)}.mdx`))
  const days = Object.fromEntries([...pages].map(([locale, { days: dates }]) => [locale, dates]))

  return [
    `export const CHANGELOG_DAYS = ${toScriptJson(days)}`,
    `export const CHANGELOG_PAGES = {${paths.map((path) => lazyImportEntry({ key: path, moduleId: pageModuleId(path) })).join(",")}}`,
  ].join("\n")
}

export const changelogPages = (): Plugin => {
  const config = { root: "", serving: false }
  const builds = new Map<string, Promise<Pages>>()

  const pagesOf = (): Promise<Pages> => {
    const built =
      builds.get(config.root) ??
      Promise.all(
        localesOf(config.root).map(async (locale) => [locale, await listChangelogPages({ cwd: config.root, locale })] as const),
      ).then((entries) => new Map(entries))
    builds.set(config.root, built)

    return built
  }

  const watchEntries = (context: { addWatchFile: (file: string) => void }): void => {
    if (config.serving) {
      for (const file of globSync(`${CHANGELOG_DIRECTORY}/*.mdx`, { cwd: config.root })) {
        context.addWatchFile(join(config.root, file))
      }
    }
  }

  return {
    configResolved({ command, root }) {
      Object.assign(config, { root, serving: command === "serve" })
    },

    enforce: "pre",
    load: {
      filter: { id: RESOLVED_MODULE_IDS },

      async handler(id) {
        const module = id.slice(RESOLVED.length)
        watchEntries(this)
        const pages = await pagesOf()

        if (module === MODULE_ID) {
          return pagesModule(pages)
        }

        const groups = PAGE_MODULE.exec(module)?.groups

        const source = pages.get(groups?.["locale"] ?? "")?.pages.get(Number(groups?.["page"]))
        if (source === undefined) {
          throw new Error(`No changelog page ${String(groups?.["path"])} in ${CHANGELOG_DIRECTORY}`)
        }

        return source
      },
    },
    name: "saasyland:changelog-pages",
    resolveId: {
      filter: { id: MODULE_IDS },
      handler: (id) => `${RESOLVED}${id}`,
    },
    transform: {
      filter: { id: CHANGELOG_PAGE_FILE },

      handler(source, id) {
        watchEntries(this)

        return listChangelogEntries({ cwd: config.root, path: id, source })
      },

      order: "pre",
    },

    watchChange(id) {
      if (!relative(join(config.root, CHANGELOG_DIRECTORY), id).startsWith("..")) {
        builds.clear()
      }
    },
  }
}
