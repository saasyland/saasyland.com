import { createHash } from "node:crypto"
import { globSync } from "node:fs"
import { readFile } from "node:fs/promises"
import type { ServerResponse } from "node:http"
import { basename, extname, join, relative } from "node:path"
import sharp from "sharp"
import { type Plugin, runnerImport } from "vite-plus"
import * as zod from "zod"

import { BLOG_COVER } from "../../data/blog.ts"
import { toScriptJson } from "../../lib/encoding/script-json.ts"
import { attemptAsync } from "../../lib/errors/result.ts"
import { CONTENT_TYPE } from "../../modules/_core/constants/api.ts"
import { APP_SLUG } from "../../presentation/branding/index.ts"
import {
  ASSETS_DIRECTORY,
  BLOG_INDEX,
  CONTENT_DIRECTORY,
  CONTENT_FILES,
  CONTENT_INDEXES_MODULE,
  CONTENT_INDEX_BUILDER,
  CONTENT_MODULE_IDS,
  COVER_EXTENSION,
  DOCS_INDEX,
  DOCS_PAGES,
  DOCS_SEARCH_MODULE,
  RESOLVED_CONTENT_MODULE_IDS,
  RESOLVED_MODULE_PREFIX,
  SEARCH_INDEX_EXTENSION,
  SEARCH_INDEX_HASH_LENGTH,
  SEARCH_INDEX_PREFIX,
  SEARCH_INDEX_REQUEST,
  SEARCH_INDEX_ROUTE,
} from "./fumadocs.constants.ts"
import type * as Builder from "./fumadocs.indexes.ts"

type ContentIndexes = Awaited<ReturnType<typeof Builder.createContentIndexes>>

type Locale = ContentIndexes["locales"][number]

const localeIndexKindSchema = zod.enum([DOCS_INDEX, DOCS_PAGES, BLOG_INDEX])
const LOCALE_INDEX = new RegExp(
  String.raw`^${CONTENT_INDEXES_MODULE}/(?<kind>${DOCS_INDEX}|${DOCS_PAGES}|${BLOG_INDEX})-(?<locale>[\w-]+)$`,
  "u",
)

export const DOCS_PAGES_MODULE = new RegExp(String.raw`^${CONTENT_INDEXES_MODULE}/${DOCS_PAGES}-[\w-]+$`, "u")

export const DOCS_PAGES_CHUNK = new RegExp(String.raw`^${DOCS_PAGES}-(?<locale>[a-z]{2}-[A-Z]{2})-[\w-]+\.js$`, "u")

const jsonModule = (data: unknown): string => `export default JSON.parse(${toScriptJson(JSON.stringify(data))})`

const lazyImportEntry = ({ key, moduleId }: { readonly key: string; readonly moduleId: string }): string =>
  `${toScriptJson(key)}: () => import(${toScriptJson(moduleId)})`

const localeIndexId = ({ kind, locale }: { readonly kind: string; readonly locale: Locale }): string =>
  `${CONTENT_INDEXES_MODULE}/${kind}-${locale}`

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

const hashOf = (data: string | Uint8Array): string => createHash("sha256").update(data).digest("hex").slice(0, SEARCH_INDEX_HASH_LENGTH)

const refuseLocale = (candidate?: string): never => {
  throw new Error(`No content index for the locale ${candidate}`)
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
    if (config.serving || image === "") {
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
      if (this.environment.config.consumer === "client") {
        for (const [fileName, source] of files) {
          this.emitFile({ fileName, source, type: "asset" })
        }
      }
    },

    name: `${APP_SLUG}:blog-covers`,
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
      runnerImport<typeof Builder>(join(config.root, CONTENT_INDEX_BUILDER), { resolve: { tsconfigPaths: true }, root: config.root }).then(
        ({ module }) => module.createContentIndexes({ dated: !config.serving, root: config.root }),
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
        filter: { id: RESOLVED_CONTENT_MODULE_IDS },

        async handler(id) {
          const module = id.slice(RESOLVED_MODULE_PREFIX.length)
          if (config.serving) {
            for (const file of globSync(CONTENT_FILES, { cwd: config.root })) {
              this.addWatchFile(join(config.root, file))
            }
          }

          const { locales } = await contentIndexesOf()

          if (module === CONTENT_INDEXES_MODULE) {
            return loadersModule(locales)
          }

          if (module === DOCS_SEARCH_MODULE) {
            const urls = await Promise.all(
              locales.map(async (locale) => {
                if (config.serving) {
                  return [locale, `${SEARCH_INDEX_ROUTE}${SEARCH_INDEX_PREFIX}${locale}${SEARCH_INDEX_EXTENSION}`] as const
                }

                const json = await searchIndexOf(locale)
                const fileName = `${ASSETS_DIRECTORY}${SEARCH_INDEX_PREFIX}${locale}-${hashOf(json)}${SEARCH_INDEX_EXTENSION}`
                if (this.environment.config.consumer === "client") {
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
      name: `${APP_SLUG}:content-indexes`,
      resolveId: {
        filter: { id: CONTENT_MODULE_IDS },
        handler: (id) => `${RESOLVED_MODULE_PREFIX}${id}`,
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
