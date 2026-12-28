import { globSync } from "node:fs"
import { join, relative } from "node:path"
import type { Plugin } from "vite-plus"

import { toScriptJson } from "../../lib/encoding/script-json.ts"
import { APP_SLUG } from "../../presentation/branding/index.ts"
import type { I18n } from "../use-intl/i18n.types.ts"
import { listChangelogEntries, listChangelogPages } from "./fumadocs.changelog.ts"
import { FUMADOCS } from "./fumadocs.constants.ts"
import type { Fumadocs } from "./fumadocs.types.ts"
import { fumadocsZodSchemas } from "./fumadocs.zod.ts"

export const PAGE_MODULE = new RegExp(String.raw`^${FUMADOCS.CHANGELOG.PAGES_MODULE}/(?<path>(?<locale>[\w-]+)/(?<page>\d+)\.mdx)$`, "u")

type Pages = ReadonlyMap<string, Fumadocs["changelogPages"]>

const localesOf = (root: string): I18n["locale"][] =>
  globSync(FUMADOCS.CHANGELOG.PAGE_FILES, { cwd: root }).flatMap(
    (page) => fumadocsZodSchemas.page.safeParse(FUMADOCS.MDX_FILE_LOCALE.exec(page)?.groups).data?.locale ?? [],
  )

const pageModuleId = (path: string): string => `${FUMADOCS.CHANGELOG.PAGES_MODULE}/${path}`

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
    const built = builds.get(config.root) ?? listChangelogPages({ cwd: config.root, locales: localesOf(config.root) })
    builds.set(config.root, built)

    return built
  }

  const watchEntries = (context: { addWatchFile: (file: string) => void }): void => {
    if (config.serving) {
      for (const file of globSync(`${FUMADOCS.CHANGELOG.DIRECTORY}/*.mdx`, { cwd: config.root })) {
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
      filter: { id: FUMADOCS.CHANGELOG.RESOLVED_MODULE_IDS },

      async handler(id) {
        const module = id.slice(FUMADOCS.RESOLVED_MODULE_PREFIX.length)
        watchEntries(this)
        const pages = await pagesOf()

        if (module === FUMADOCS.CHANGELOG.PAGES_MODULE) {
          return pagesModule(pages)
        }

        const groups = PAGE_MODULE.exec(module)?.groups

        const source = pages.get(groups?.["locale"] ?? "")?.pages.get(Number(groups?.["page"]))
        if (source) {
          return source
        }

        throw new Error(`No changelog page ${groups?.["path"]} in ${FUMADOCS.CHANGELOG.DIRECTORY}`)
      },
    },
    name: `${APP_SLUG}:changelog-pages`,
    resolveId: {
      filter: { id: FUMADOCS.CHANGELOG.MODULE_IDS },
      handler: (id) => `${FUMADOCS.RESOLVED_MODULE_PREFIX}${id}`,
    },
    transform: {
      filter: { id: FUMADOCS.CHANGELOG.PAGE_PATH },

      handler(source, id) {
        watchEntries(this)

        return listChangelogEntries({ cwd: config.root, path: id, source })
      },

      order: "pre",
    },

    watchChange(id) {
      if (relative(join(config.root, FUMADOCS.CHANGELOG.DIRECTORY), id).startsWith("..")) {
        return
      }

      builds.clear()
    },
  }
}
