import { createHash } from "node:crypto"
import { globSync } from "node:fs"
import { readFile } from "node:fs/promises"
import type { ServerResponse } from "node:http"
import { basename, extname, join, relative } from "node:path"
import sharp from "sharp"
import { type Plugin, runnerImport } from "vite-plus"
import type * as zod from "zod"

import { toScriptJson } from "../../lib/encoding/script-json.ts"
import { attemptAsync } from "../../lib/errors/result.ts"
import { BLOG } from "../../modules/_core/constants/blog.ts"
import { HTTP } from "../../modules/_core/constants/http.ts"
import { APP_SLUG } from "../../presentation/branding/index.ts"
import type { I18n } from "../use-intl/i18n.types.ts"
import { FUMADOCS } from "./fumadocs.constants.ts"
import type * as Builder from "./fumadocs.indexes.ts"
import type { Fumadocs } from "./fumadocs.types.ts"
import { fumadocsZodSchemas } from "./fumadocs.zod.ts"

const LOCALE_INDEX = new RegExp(
  String.raw`^${FUMADOCS.CONTENT.INDEXES_MODULE}/(?<kind>${FUMADOCS.DOCS.INDEX}|${FUMADOCS.DOCS.PAGES}|${FUMADOCS.BLOG.INDEX})-(?<locale>[\w-]+)$`,
  "u",
)

export const DOCS_PAGES_MODULE = new RegExp(String.raw`^${FUMADOCS.CONTENT.INDEXES_MODULE}/${FUMADOCS.DOCS.PAGES}-[\w-]+$`, "u")

export const DOCS_PAGES_CHUNK = new RegExp(String.raw`^${FUMADOCS.DOCS.PAGES}-(?<locale>[a-z]{2}-[A-Z]{2})-[\w-]+\.js$`, "u")

const jsonModule = (data: object): string => `export default JSON.parse(${toScriptJson(JSON.stringify(data))})`

const lazyImportEntry = ({ key, moduleId }: { readonly key: string; readonly moduleId: string }): string =>
  `${toScriptJson(key)}: () => import(${toScriptJson(moduleId)})`

const localeIndexId = ({ kind, locale }: { readonly kind: string; readonly locale: I18n["locale"] }): string =>
  `${FUMADOCS.CONTENT.INDEXES_MODULE}/${kind}-${locale}`

const importers = ({ kind, locales }: { readonly kind: string; readonly locales: readonly I18n["locale"][] }): string =>
  `{${locales.map((locale) => lazyImportEntry({ key: locale, moduleId: localeIndexId({ kind, locale }) })).join(",")}}`

const loadersModule = (locales: readonly I18n["locale"][]): string =>
  [
    `const DOCS = ${importers({ kind: FUMADOCS.DOCS.INDEX, locales })}`,
    `const DOCS_PAGES = ${importers({ kind: FUMADOCS.DOCS.PAGES, locales })}`,
    `const BLOG = ${importers({ kind: FUMADOCS.BLOG.INDEX, locales })}`,
    "export const loadDocsIndex = (locale) => DOCS[locale]().then((module) => module.default)",
    "export const loadDocsPages = (locale) => DOCS_PAGES[locale]().then((module) => module.default)",
    "export const loadBlogIndex = (locale) => BLOG[locale]().then((module) => module.default)",
  ].join("\n")

const hashOf = (data: string | Uint8Array): string =>
  createHash("sha256").update(data).digest("hex").slice(0, FUMADOCS.SEARCH.INDEX_HASH_LENGTH)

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
      BLOG.COVER.COPY_WIDTHS.map(async (width) => ({
        copy: await sharp(source).resize({ width }).webp({ quality: BLOG.COVER.QUALITY }).toBuffer(),
        width,
      })),
    )

    return [...smaller, { copy: source, width: BLOG.COVER.WIDTH }]
      .map(({ copy, width }) => {
        const fileName = `${FUMADOCS.ASSETS_DIRECTORY}${basename(image, extname(image))}-${width}-${hashOf(copy)}${FUMADOCS.COVER_EXTENSION}`
        files.set(fileName, copy)

        return `${config.base}${fileName} ${width}w`
      })
      .join(", ")
  }

  const srcSet = async (image?: string): Promise<string> => {
    if (config.serving || !image) {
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
    response.setHeader("Content-Type", HTTP.CONTENT_TYPE.JSON)
    response.end(json.value)

    return
  }

  next(json.error)
}

const contentReader = ({
  config,
  coverSrcSet,
}: {
  readonly config: { readonly root: string; readonly serving: boolean }
  readonly coverSrcSet: ReturnType<typeof blogCovers>["srcSet"]
}) => {
  const builds = new Map<string, Promise<Fumadocs["contentIndexes"]>>()
  const searchIndexes = new Map<I18n["locale"], Promise<string>>()
  const docsIndexes = new Map<I18n["locale"], Promise<Fumadocs["docsIndex"]>>()

  const buildContentIndexes = async (): Promise<Fumadocs["contentIndexes"]> => {
    const { module } = await runnerImport<typeof Builder>(join(config.root, FUMADOCS.CONTENT.INDEX_BUILDER), {
      resolve: { tsconfigPaths: true },
      root: config.root,
    })

    return module.createContentIndexes({ dated: !config.serving, root: config.root })
  }

  const contentIndexesOf = (): Promise<Fumadocs["contentIndexes"]> => {
    const built = builds.get(config.root) ?? buildContentIndexes()
    builds.set(config.root, built)

    return built
  }

  const localeOf = async (candidate?: string): Promise<I18n["locale"]> => {
    const { locales } = await contentIndexesOf()

    return locales.find((supported) => supported === candidate) ?? refuseLocale(candidate)
  }

  const buildSearchIndex = async (locale: I18n["locale"]): Promise<string> => {
    const { search } = await contentIndexesOf()

    return JSON.stringify(await search(locale))
  }

  const searchIndexOf = (locale: I18n["locale"]): Promise<string> => {
    const built = searchIndexes.get(locale) ?? buildSearchIndex(locale)
    searchIndexes.set(locale, built)

    return built
  }

  const buildDocsIndex = async (locale: I18n["locale"]): Promise<Fumadocs["docsIndex"]> => {
    const { docs } = await contentIndexesOf()

    return docs(locale)
  }

  const docsIndexOf = (locale: I18n["locale"]): Promise<Fumadocs["docsIndex"]> => {
    const built = docsIndexes.get(locale) ?? buildDocsIndex(locale)
    docsIndexes.set(locale, built)

    return built
  }

  const localeIndexOf = async ({
    kind,
    locale,
  }: {
    readonly kind: zod.infer<typeof fumadocsZodSchemas.localeIndexKind>
    readonly locale: I18n["locale"]
  }): Promise<Fumadocs["blogIndex"] | Fumadocs["docsIndex"]["pages"] | Fumadocs["docsNavigation"]> => {
    if (kind === FUMADOCS.BLOG.INDEX) {
      const { blog } = await contentIndexesOf()

      return blog({ coverSrcSet, locale })
    }

    const { pages, tree } = await docsIndexOf(locale)
    if (kind === FUMADOCS.DOCS.PAGES) {
      return pages
    }

    return { tree }
  }

  const clear = (): void => {
    builds.clear()
    searchIndexes.clear()
    docsIndexes.clear()
  }

  return { clear, contentIndexesOf, localeIndexOf, localeOf, searchIndexOf }
}

export const contentIndexes = (): Plugin[] => {
  const config = { base: "/", root: "", serving: false }
  const covers = blogCovers()
  const { clear, contentIndexesOf, localeIndexOf, localeOf, searchIndexOf } = contentReader({ config, coverSrcSet: covers.srcSet })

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
        server.middlewares.use(FUMADOCS.SEARCH.INDEX_ROUTE, (request, response, next) => {
          const requested = FUMADOCS.SEARCH.INDEX_REQUEST.exec(String(request.url))?.groups?.["locale"]

          void answerJson({ next, read: async () => searchIndexOf(await localeOf(requested)), response })
        })
      },

      load: {
        filter: { id: FUMADOCS.CONTENT.RESOLVED_MODULE_IDS },

        async handler(id) {
          const module = id.slice(FUMADOCS.RESOLVED_MODULE_PREFIX.length)
          if (config.serving) {
            for (const file of globSync(FUMADOCS.CONTENT.FILES, { cwd: config.root })) {
              this.addWatchFile(join(config.root, file))
            }
          }

          const { locales } = await contentIndexesOf()

          if (module === FUMADOCS.CONTENT.INDEXES_MODULE) {
            return loadersModule(locales)
          }

          if (module === FUMADOCS.DOCS.SEARCH_MODULE) {
            const urls = await Promise.all(
              locales.map(async (locale) => {
                if (config.serving) {
                  return [
                    locale,
                    `${FUMADOCS.SEARCH.INDEX_ROUTE}${FUMADOCS.SEARCH.INDEX_PREFIX}${locale}${FUMADOCS.SEARCH.INDEX_EXTENSION}`,
                  ] as const
                }

                const json = await searchIndexOf(locale)
                const fileName = `${FUMADOCS.ASSETS_DIRECTORY}${FUMADOCS.SEARCH.INDEX_PREFIX}${locale}-${hashOf(json)}${FUMADOCS.SEARCH.INDEX_EXTENSION}`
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

          return jsonModule(await localeIndexOf({ kind: fumadocsZodSchemas.localeIndexKind.parse(groups?.["kind"]), locale }))
        },
      },
      name: `${APP_SLUG}:content-indexes`,
      resolveId: {
        filter: { id: FUMADOCS.CONTENT.MODULE_IDS },
        handler: (id) => `${FUMADOCS.RESOLVED_MODULE_PREFIX}${id}`,
      },

      watchChange(id) {
        if (relative(join(config.root, FUMADOCS.CONTENT.DIRECTORY), id).startsWith("..")) {
          return
        }

        clear()
      },
    },
  ]
}
