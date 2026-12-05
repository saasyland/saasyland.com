import { globSync } from "node:fs"
import { join, relative } from "node:path"
import type { Plugin } from "vite-plus"

import { listChangelogDays } from "../src/integrations/fumadocs/fumadocs.changelog.ts"
import { CHANGELOG_DIRECTORY } from "../src/lib/changelog.ts"
import { toScriptJson } from "../src/lib/script-json.ts"

const MODULE_ID = "virtual:changelog-days"
const MODULE_IDS = /^virtual:changelog-days(?:\/|$)/u
const RESOLVED_MODULE_IDS = /^\0virtual:changelog-days(?:\/|$)/u
const RESOLVED = "\0"
const DAY_MODULE = new RegExp(`^${MODULE_ID}/(?<page>(?<locale>[\\w-]+)/(?<date>[\\d-]+)\\.mdx)$`, "u")
const CHANGELOG_PAGES = "content/docs/project/changelog.*.mdx"
const PAGE_LOCALE = /\.(?<locale>[\w-]+)\.mdx$/u

type Days = ReadonlyMap<string, ReadonlyMap<string, string>>

const localesOf = (root: string): string[] =>
  globSync(CHANGELOG_PAGES, { cwd: root }).flatMap((page) => {
    const locale = PAGE_LOCALE.exec(page)?.groups?.["locale"]

    return locale === undefined ? [] : [locale]
  })

const daysModule = (days: Days): string => {
  const pages = [...days].flatMap(([locale, sources]) => [...sources.keys()].map((date) => `${locale}/${date}.mdx`))
  const dates = Object.fromEntries([...days].map(([locale, sources]) => [locale, [...sources.keys()]]))

  return [
    `export const CHANGELOG_DAYS = ${toScriptJson(dates)}`,
    `export const CHANGELOG_DAY_PAGES = {${pages.map((page) => `${toScriptJson(page)}: () => import(${toScriptJson(`${MODULE_ID}/${page}`)})`).join(",")}}`,
  ].join("\n")
}

export const changelogDays = (): Plugin => {
  const config = { root: "", serving: false }
  const builds = new Map<string, Promise<Days>>()

  const daysOf = (): Promise<Days> => {
    const built =
      builds.get(config.root) ??
      Promise.all(
        localesOf(config.root).map(async (locale) => [locale, await listChangelogDays({ cwd: config.root, locale })] as const),
      ).then((entries) => new Map(entries))
    builds.set(config.root, built)

    return built
  }

  return {
    configResolved({ command, root }) {
      Object.assign(config, { root, serving: command === "serve" })
    },
    load: {
      filter: { id: RESOLVED_MODULE_IDS },
      async handler(id) {
        const module = id.slice(RESOLVED.length)
        if (config.serving) {
          for (const file of globSync(`${CHANGELOG_DIRECTORY}/*.mdx`, { cwd: config.root })) {
            this.addWatchFile(join(config.root, file))
          }
        }
        const days = await daysOf()

        if (module === MODULE_ID) {
          return daysModule(days)
        }

        const groups = DAY_MODULE.exec(module)?.groups
        const source = days.get(groups?.["locale"] ?? "")?.get(groups?.["date"] ?? "")
        if (source === undefined) {
          throw new Error(`No changelog day ${String(groups?.["page"])} in ${CHANGELOG_DIRECTORY}`)
        }

        return source
      },
    },
    name: "saasyland:changelog-days",
    resolveId: {
      filter: { id: MODULE_IDS },
      handler: (id) => `${RESOLVED}${id}`,
    },
    watchChange(id) {
      if (!relative(join(config.root, CHANGELOG_DIRECTORY), id).startsWith("..")) {
        builds.clear()
      }
    },
  }
}
