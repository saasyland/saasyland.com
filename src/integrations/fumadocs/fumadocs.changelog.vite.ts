import { globSync } from "node:fs"
import { join, relative } from "node:path"
import type { Plugin } from "vite-plus"

import { toScriptJson } from "../../lib/encoding/script-json.ts"
import { APP_SLUG } from "../../presentation/branding/index.ts"
import { type ChangelogPages, listChangelogEntries, listChangelogPages } from "./fumadocs.changelog.ts"
import {
  CHANGELOG_DIRECTORY,
  CHANGELOG_MODULE_IDS,
  CHANGELOG_PAGES_MODULE,
  CHANGELOG_PAGE_FILES,
  CHANGELOG_PAGE_PATH,
  MDX_FILE_LOCALE,
  RESOLVED_CHANGELOG_MODULE_IDS,
  RESOLVED_MODULE_PREFIX,
} from "./fumadocs.constants.ts"

export const PAGE_MODULE = new RegExp(String.raw`^${CHANGELOG_PAGES_MODULE}/(?<path>(?<locale>[\w-]+)/(?<page>\d+)\.mdx)$`, "u")

type Pages = ReadonlyMap<string, ChangelogPages>

const localesOf = (root: string): string[] =>
  globSync(CHANGELOG_PAGE_FILES, { cwd: root }).flatMap((page) => MDX_FILE_LOCALE.exec(page)?.groups?.["locale"] ?? [])

const pageModuleId = (path: string): string => `${CHANGELOG_PAGES_MODULE}/${path}`

const lazyImportEntry = ({ key, moduleId }: { readonly key: string; readonly moduleId: string }): string =>
  `${toScriptJson(key)}: () => import(${toScriptJson(moduleId)})`

const pagesModule = (pages: Pages): string => {
  const paths = [...pages].flatMap(([locale, changelog]) => [...changelog.pages.keys()].map((page) => `${locale}/${page}.mdx`))
  const days = Object.fromEntries([...pages].map(([locale, changelog]) => [locale, changelog.days]))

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
      filter: { id: RESOLVED_CHANGELOG_MODULE_IDS },

      async handler(id) {
        const module = id.slice(RESOLVED_MODULE_PREFIX.length)
        watchEntries(this)
        const pages = await pagesOf()

        if (module === CHANGELOG_PAGES_MODULE) {
          return pagesModule(pages)
        }

        const groups = PAGE_MODULE.exec(module)?.groups

        const source = pages.get(groups?.["locale"] ?? "")?.pages.get(Number(groups?.["page"])) ?? ""
        if (source === "") {
          throw new Error(`No changelog page ${groups?.["path"]} in ${CHANGELOG_DIRECTORY}`)
        }

        return source
      },
    },
    name: `${APP_SLUG}:changelog-pages`,
    resolveId: {
      filter: { id: CHANGELOG_MODULE_IDS },
      handler: (id) => `${RESOLVED_MODULE_PREFIX}${id}`,
    },
    transform: {
      filter: { id: CHANGELOG_PAGE_PATH },

      handler(source, id) {
        watchEntries(this)

        return listChangelogEntries({ cwd: config.root, path: id, source })
      },

      order: "pre",
    },

    watchChange(id) {
      if (relative(join(config.root, CHANGELOG_DIRECTORY), id).startsWith("..")) {
        return
      }

      builds.clear()
    },
  }
}
