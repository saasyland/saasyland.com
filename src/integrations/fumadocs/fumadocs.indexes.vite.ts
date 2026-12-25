import { createHash } from "node:crypto"
import { globSync } from "node:fs"
import { readFile } from "node:fs/promises"
import type { ServerResponse } from "node:http"
import { basename, extname, join, relative } from "node:path"
import sharp from "sharp"
import { type Plugin, runnerImport } from "vite-plus"
import * as zod from "zod"

import { BLOG_COVER } from "../../data/blog.ts"
import { attemptAsync } from "../../lib/result.ts"
import { toScriptJson } from "../../lib/script-json.ts"
import { CONTENT_TYPE } from "../../modules/_core/constants/api.ts"
import { BUILD_FILES_DIRECTORY } from "../../platform/static-files.ts"
import type * as Builder from "./fumadocs.indexes.ts"

type ContentIndexes = Awaited<ReturnType<typeof Builder.createContentIndexes>>

type Locale = ContentIndexes["locales"][number]

const MODULE_ID = "virtual:content-indexes"
const SEARCH_MODULE_ID = "virtual:docs-search"
const MODULE_IDS = /^virtual:(?:content-indexes|docs-search)(?:\/|$)/u
const RESOLVED_MODULE_IDS = /^\0virtual:(?:content-indexes|docs-search)(?:\/|$)/u
const RESOLVED = "\0"
const DOCS_INDEX = "docs-index"
const DOCS_PAGES = "docs-pages"
const BLOG_INDEX = "blog-index"
const localeIndexKindSchema = zod.enum([DOCS_INDEX, DOCS_PAGES, BLOG_INDEX])
const LOCALE_INDEX = new RegExp(String.raw`^${MODULE_ID}/(?<kind>${DOCS_INDEX}|${DOCS_PAGES}|${BLOG_INDEX})-(?<locale>[\w-]+)$`, "u")

export const DOCS_PAGES_MODULE = new RegExp(String.raw`^${MODULE_ID}/${DOCS_PAGES}-[\w-]+$`, "u")

export const DOCS_PAGES_CHUNK = new RegExp(String.raw`^${DOCS_PAGES}-(?<locale>[a-z]{2}-[A-Z]{2})-[\w-]+\.js$`, "u")
const BUILDER = "src/integrations/fumadocs/fumadocs.indexes.ts"
const CONTENT_FILES = "content/**/*.{json,mdx}"
const CONTENT_DIRECTORY = "content"
const SEARCH_INDEX = "search-index-"
const SEARCH_INDEX_EXTENSION = ".json"
const SEARCH_INDEX_ROUTE = "/@content-indexes/"
const SEARCH_INDEX_REQUEST = /^\/search-index-(?<locale>[\w-]+)\.json$/u
const ASSETS_DIRECTORY = `${BUILD_FILES_DIRECTORY}/`
const HASH_LENGTH = 8
const COVER_EXTENSION = ".webp"
const CLIENT = "client"

const jsonModule = (data: unknown): string => `export default JSON.parse(${toScriptJson(JSON.stringify(data))})`

const lazyImportEntry = ({ key, moduleId }: { readonly key: string; readonly moduleId: string }): string =>
  `${toScriptJson(key)}: () => import(${toScriptJson(moduleId)})`

const localeIndexId = ({ kind, locale }: { readonly kind: string; readonly locale: Locale }): string => `${MODULE_ID}/${kind}-${locale}`

const importers = ({ kind, locales }: { readonly kind: string; readonly locales: readonly Locale[] }): string =>
  `{${locales.map((locale) => lazyImportEntry({ key: locale, moduleId: localeIndexId({ kind, locale }) })).join(",")}}`

const loadersModule = (locales: readonly Locale[]): string =>
  [
    `const DOCS = ${importers({ kind: DOCS_INDEX, locales })}`,
    `const DOCS_PAGES = ${importers({ kind: DOCS_PAGES, locales })}`,
    `const BLOG = ${importers({ kind: BLOG_INDEX, locales })}`,
    "export const loadDocsIndex = (locale) => DOCS[locale]().then((module) => module.default)",
    "export const loadDocsPages = (locale) => DOCS_PAGES[locale]().then((module) => module.default)",
    "export const loadBlogIndex = (locale) => BLOG[locale]().then((module) => module.default)",
  ].join("\n")

const hashOf = (data: string | Uint8Array): string => createHash("sha256").update(data).digest("hex").slice(0, HASH_LENGTH)

const refuseLocale = (candidate?: string): never => {
  throw new Error(`No content index for the locale ${String(candidate)}`)
}

const blogCovers = () => {
  const config = { base: "/", publicDir: "", serving: false }
  const srcSets = new Map<string, Promise<string>>()
  const files = new Map<string, Buffer>()

  const copiesOf = async (image: string): Promise<string> => {
    const source = await readFile(join(config.publicDir, image))
    const smaller = await Promise.all(
      BLOG_COVER.COPY_WIDTHS.map(async (width) => ({
        copy: await sharp(source).resize({ width }).webp({ quality: BLOG_COVER.QUALITY }).toBuffer(),
        width,
      })),
    )

    return [...smaller, { copy: source, width: BLOG_COVER.WIDTH }]
      .map(({ copy, width }) => {
        const fileName = `${ASSETS_DIRECTORY}${basename(image, extname(image))}-${width}-${hashOf(copy)}${COVER_EXTENSION}`
        files.set(fileName, copy)

        return `${config.base}${fileName} ${width}w`
      })
      .join(", ")
  }

  const srcSet = async (image = ""): Promise<string> => {
    if (config.serving || image.length === 0) {
      return ""
    }

    const built = srcSets.get(image) ?? copiesOf(image)
    srcSets.set(image, built)

    return built
  }

  const plugin: Plugin = {
    configResolved({ base, command, publicDir }) {
      Object.assign(config, { base, publicDir, serving: command === "serve" })
    },

    generateBundle() {
      if (this.environment.config.consumer === CLIENT) {
        for (const [fileName, source] of files) {
          this.emitFile({ fileName, source, type: "asset" })
        }
      }
    },

    name: "saasyland:blog-covers",
  }

  return { plugin, srcSet }
}

const answerJson = async ({
  next,
  read,
  response,
}: {
  readonly next: (error: Error) => void
  readonly read: () => Promise<string>
  readonly response: ServerResponse
}): Promise<void> => {
  const json = await attemptAsync(read)

  if (json.ok) {
    response.setHeader("Content-Type", CONTENT_TYPE.JSON)
    response.end(json.value)

    return
  }

  next(json.error)
}

export const contentIndexes = (): Plugin[] => {
  const config = { base: "/", root: "", serving: false }
  const builds = new Map<string, Promise<ContentIndexes>>()
  const searchIndexes = new Map<Locale, Promise<string>>()
  const docsIndexes = new Map<Locale, Promise<Builder.DocsIndex>>()
  const covers = blogCovers()

  const contentIndexesOf = (): Promise<ContentIndexes> => {
    const built =
      builds.get(config.root) ??
      runnerImport<typeof Builder>(join(config.root, BUILDER), { resolve: { tsconfigPaths: true }, root: config.root }).then(({ module }) =>
        module.createContentIndexes({ dated: !config.serving, root: config.root }),
      )
    builds.set(config.root, built)

    return built
  }

  const localeOf = async (candidate?: string): Promise<Locale> => {
    const { locales } = await contentIndexesOf()

    return locales.find((supported) => supported === candidate) ?? refuseLocale(candidate)
  }

  const searchIndexOf = (locale: Locale): Promise<string> => {
    const built = searchIndexes.get(locale) ?? contentIndexesOf().then(async ({ search }) => JSON.stringify(await search(locale)))
    searchIndexes.set(locale, built)

    return built
  }

  const docsIndexOf = (locale: Locale): Promise<Builder.DocsIndex> => {
    const built = docsIndexes.get(locale) ?? contentIndexesOf().then(({ docs }) => docs(locale))
    docsIndexes.set(locale, built)

    return built
  }

  const localeIndexOf = async ({
    kind,
    locale,
  }: {
    readonly kind: zod.infer<typeof localeIndexKindSchema>
    readonly locale: Locale
  }): Promise<unknown> => {
    if (kind === BLOG_INDEX) {
      const { blog } = await contentIndexesOf()

      return blog({ coverSrcSet: covers.srcSet, locale })
    }

    const { pages, tree } = await docsIndexOf(locale)
    if (kind === DOCS_PAGES) {
      return pages
    }

    return { tree } satisfies Builder.DocsNavigation
  }

  return [
    covers.plugin,
    {
      async buildStart() {
        if (config.serving) {
          return
        }

        const { locales } = await contentIndexesOf()
        await Promise.all(locales.map((locale) => searchIndexOf(locale)))
      },

      configResolved({ base, command, root }) {
        Object.assign(config, { base, root, serving: command === "serve" })
      },

      configureServer(server) {
        server.middlewares.use(SEARCH_INDEX_ROUTE, (request, response, next) => {
          const requested = SEARCH_INDEX_REQUEST.exec(String(request.url))?.groups?.["locale"]

          void answerJson({ next, read: async () => searchIndexOf(await localeOf(requested)), response })
        })
      },

      load: {
        filter: { id: RESOLVED_MODULE_IDS },

        async handler(id) {
          const module = id.slice(RESOLVED.length)
          if (config.serving) {
            for (const file of globSync(CONTENT_FILES, { cwd: config.root })) {
              this.addWatchFile(join(config.root, file))
            }
          }

          const { locales } = await contentIndexesOf()

          if (module === MODULE_ID) {
            return loadersModule(locales)
          }

          if (module === SEARCH_MODULE_ID) {
            const urls = await Promise.all(
              locales.map(async (locale) => {
                if (config.serving) {
                  return [locale, `${SEARCH_INDEX_ROUTE}${SEARCH_INDEX}${locale}${SEARCH_INDEX_EXTENSION}`] as const
                }

                const json = await searchIndexOf(locale)
                const fileName = `${ASSETS_DIRECTORY}${SEARCH_INDEX}${locale}-${hashOf(json)}${SEARCH_INDEX_EXTENSION}`
                if (this.environment.config.consumer === CLIENT) {
                  this.emitFile({ fileName, source: json, type: "asset" })
                }

                return [locale, `${config.base}${fileName}`] as const
              }),
            )

            return `export const SEARCH_INDEXES = ${toScriptJson(Object.fromEntries(urls))}`
          }

          const groups = LOCALE_INDEX.exec(module)?.groups
          const locale = await localeOf(groups?.["locale"])

          return jsonModule(await localeIndexOf({ kind: localeIndexKindSchema.parse(groups?.["kind"]), locale }))
        },
      },
      name: "saasyland:content-indexes",
      resolveId: {
        filter: { id: MODULE_IDS },
        handler: (id) => `${RESOLVED}${id}`,
      },

      watchChange(id) {
        if (relative(join(config.root, CONTENT_DIRECTORY), id).startsWith("..")) {
          return
        }

        builds.clear()
        searchIndexes.clear()
        docsIndexes.clear()
      },
    },
  ]
}
