import { existsSync, globSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { pathToFileURL } from "node:url"
import sharp from "sharp"
import { createBuilder, createServer } from "vite-plus"
import { describe, expect, it, onTestFinished } from "vite-plus/test"
import * as zod from "zod"

import { BUILD_FILES_DIRECTORY } from "~/src/platform/static-files"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"
import { listenLocally } from "~/src/platform/testing/lib/local-http-server"

import { contentIndexes } from "~/src/integrations/fumadocs/fumadocs.indexes.vite"

import { CONTENT_TYPE, HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { BLOG_COVER } from "~/src/data/blog"

const MODULE = "virtual:content-indexes"
const SEARCH_MODULE = "virtual:docs-search"
const LOCALES_FILE = "content/locales.json"
const DOCS_PAGE = "content/docs/index.en-US.mdx"
const LOCALES = ["en-US", "de-DE"]
const [LOCALE = "", SECOND_LOCALE = ""] = LOCALES
const ADDED_LOCALE = "fr-FR"
const UNKNOWN_LOCALE = "xx-XX"
const BASE = "/base/"
const SEARCH_ROUTE = "/@content-indexes/search-index-"
const OUT_DIR = { CLIENT: "dist/client", SERVER: "dist/server" } as const
const ENTRY = "entry.js"
const BLOG_ENTRY = "blog.js"
const COVER = "/images/blog/cover.webp"
const COVER_COPY = /-(?<width>\d+)-[\da-f]+\.webp$/u
const BUILDS_FILE = "builds.log"
const BUILT = "built\n"

const BUILDER = `import { appendFileSync, readFileSync } from "node:fs"
import { join } from "node:path"

export const createContentIndexes = async ({ dated, root }) => {
  appendFileSync(join(root, "${BUILDS_FILE}"), ${JSON.stringify(BUILT)})

  return {
    blog: async ({ coverSrcSet, locale }) => [
      { imageSrcSet: await coverSrcSet("${COVER}"), locale, title: "Post" },
      { imageSrcSet: await coverSrcSet(), locale, title: "Post without a cover" },
    ],
    docs: async (locale) => ({ pages: { [locale]: "Page" }, tree: { name: locale } }),
    locales: JSON.parse(readFileSync(join(root, "${LOCALES_FILE}"), "utf8")),
    search: async (locale) => ({ dated, locale }),
  }
}
`

const loaderSchema = zod.custom<(locale: string) => Promise<unknown>>((value) => typeof value === "function")
const loadersSchema = zod.object({ loadBlogIndex: loaderSchema, loadDocsIndex: loaderSchema, loadDocsPages: loaderSchema })
const searchSchema = zod.object({ SEARCH_INDEXES: zod.record(zod.string(), zod.string()) })

const project = (): string =>
  createContentDirectory({
    [BLOG_ENTRY]: `export { loadBlogIndex } from "${MODULE}"\n`,
    [DOCS_PAGE]: "# Docs\n",
    [ENTRY]: `import { SEARCH_INDEXES } from "${SEARCH_MODULE}"\nconsole.log(SEARCH_INDEXES)\n`,
    [LOCALES_FILE]: JSON.stringify(LOCALES),
    "src/integrations/fumadocs/fumadocs.indexes.ts": BUILDER,
  })

const serve = async ({ middlewareMode = false, root = project() } = {}) => {
  const server = await createServer({
    appType: "custom",
    configFile: false,
    logLevel: "silent",
    plugins: [contentIndexes()],
    root,
    server: { middlewareMode, watch: null, ws: false },
  })
  onTestFinished(() => server.close())

  return {
    request: await listenLocally(server.middlewares),
    root: realpathSync(root),
    server,
  }
}

const build = async ({ entry, root }: { readonly entry: string; readonly root: string }): Promise<void> => {
  const builder = await createBuilder({
    base: BASE,
    builder: {},
    configFile: false,
    environments: {
      client: { build: { outDir: OUT_DIR.CLIENT, rolldownOptions: { input: join(root, entry) } } },
      ssr: { build: { outDir: OUT_DIR.SERVER, rolldownOptions: { input: join(root, entry) } } },
    },
    logLevel: "silent",
    plugins: [contentIndexes()],
    root,
  })

  await builder.buildApp()
}

describe("the content index modules", () => {
  it("load each locale's docs navigation, docs pages and blog index on demand", async () => {
    const { server } = await serve()
    const indexes = loadersSchema.parse(await server.ssrLoadModule(MODULE))

    await expect(indexes.loadDocsIndex(LOCALE)).resolves.toStrictEqual({ tree: { name: LOCALE } })
    await expect(indexes.loadDocsPages(SECOND_LOCALE)).resolves.toStrictEqual({ [SECOND_LOCALE]: "Page" })
    await expect(indexes.loadBlogIndex(LOCALE)).resolves.toStrictEqual([
      { imageSrcSet: "", locale: LOCALE, title: "Post" },
      { imageSrcSet: "", locale: LOCALE, title: "Post without a cover" },
    ])
  })

  it("are built once, when a module first asks for them, not when the dev server starts", async () => {
    const { root, server } = await serve({ middlewareMode: true })

    expect(existsSync(join(root, BUILDS_FILE))).toBe(false)

    await loadersSchema.parse(await server.ssrLoadModule(MODULE)).loadDocsIndex(LOCALE)
    await server.ssrLoadModule(SEARCH_MODULE)

    expect(readFileSync(join(root, BUILDS_FILE), "utf8")).toBe(BUILT)
  })

  it("refuse a locale the content has no index for, and leave every other module to the other plugins", async () => {
    const { server } = await serve()
    const { pluginContainer } = server.environments.ssr

    await expect(pluginContainer.load(`\0${MODULE}/docs-index-${UNKNOWN_LOCALE}`)).rejects.toThrow(
      `No content index for the locale ${UNKNOWN_LOCALE}`,
    )
    await expect(pluginContainer.load(`\0${MODULE}/search-${LOCALE}`)).rejects.toThrow("No content index for the locale undefined")
    await expect(pluginContainer.resolveId(`${MODULE}x`)).resolves.toBeNull()
  })
})

describe("the docs search in development", () => {
  it("points each locale at the dev server, which answers with the locale's undated search index", async () => {
    const { request, server } = await serve()
    const { SEARCH_INDEXES } = searchSchema.parse(await server.ssrLoadModule(SEARCH_MODULE))

    expect(SEARCH_INDEXES).toStrictEqual({
      [LOCALE]: `${SEARCH_ROUTE}${LOCALE}.json`,
      [SECOND_LOCALE]: `${SEARCH_ROUTE}${SECOND_LOCALE}.json`,
    })
    await expect(request(`${SEARCH_ROUTE}${LOCALE}.json`)).resolves.toStrictEqual({
      body: JSON.stringify({ dated: false, locale: LOCALE }),
      status: HTTP_STATUS.OK,
      type: CONTENT_TYPE.JSON,
    })
  })

  it("passes a request for a locale without content, or for another file, to the dev server's error handler", async () => {
    const { request } = await serve()

    await expect(request(`${SEARCH_ROUTE}${UNKNOWN_LOCALE}.json`)).resolves.toMatchObject({ status: HTTP_STATUS.INTERNAL_SERVER_ERROR })
    await expect(request("/@content-indexes/other.json")).resolves.toMatchObject({ status: HTTP_STATUS.INTERNAL_SERVER_ERROR })
  })

  it("watches every content file, and builds the indexes again only when one of them changes", async () => {
    const { root, server } = await serve()
    const { pluginContainer } = server.environments.ssr

    await expect(pluginContainer.load(`\0${MODULE}`)).resolves.not.toContain(ADDED_LOCALE)
    expect(pluginContainer.watchFiles).toStrictEqual(new Set([join(root, DOCS_PAGE), join(root, LOCALES_FILE)]))

    writeFileSync(join(root, LOCALES_FILE), JSON.stringify([...LOCALES, ADDED_LOCALE]))
    await server.pluginContainer.watchChange(join(root, ENTRY), { event: "update" })

    await expect(pluginContainer.load(`\0${MODULE}`)).resolves.not.toContain(ADDED_LOCALE)
    expect(readFileSync(join(root, BUILDS_FILE), "utf8")).toBe(BUILT)

    await server.pluginContainer.watchChange(join(root, LOCALES_FILE), { event: "update" })

    await expect(pluginContainer.load(`\0${MODULE}`)).resolves.toContain(`${MODULE}/docs-index-${ADDED_LOCALE}`)
    expect(readFileSync(join(root, BUILDS_FILE), "utf8")).toBe(BUILT.repeat(2))
  })
})

describe("the docs search in a production build", () => {
  it("emits each locale's dated search index as a hashed client file, and points the client and the server at it", async () => {
    const root = project()
    await build({ entry: ENTRY, root })

    const [searchIndex = ""] = globSync(`${BUILD_FILES_DIRECTORY}/search-index-${LOCALE}-*.json`, { cwd: join(root, OUT_DIR.CLIENT) })

    expect(readFileSync(join(root, OUT_DIR.CLIENT, searchIndex), "utf8")).toBe(JSON.stringify({ dated: true, locale: LOCALE }))
    expect(globSync(`${OUT_DIR.SERVER}/**/*.json`, { cwd: root })).toStrictEqual([])

    const bundles = globSync(`{${OUT_DIR.CLIENT},${OUT_DIR.SERVER}}/**/*.{js,mjs}`, { cwd: root })

    expect(bundles).toHaveLength(2)

    for (const bundle of bundles) {
      expect(readFileSync(join(root, bundle), "utf8")).toContain(`${BASE}${searchIndex}`)
    }
  })
})

describe("the blog covers in a production build", () => {
  it("writes each cover, and copies of it 480, 640 and 960 pixels wide, as hashed client files that the post's srcset lists", async () => {
    const root = project()
    const cover = await sharp({ create: { background: "#101820", channels: 3, height: BLOG_COVER.HEIGHT, width: BLOG_COVER.WIDTH } })
      .webp()
      .toBuffer()
    mkdirSync(dirname(join(root, "public", COVER)), { recursive: true })
    writeFileSync(join(root, "public", COVER), cover)

    await build({ entry: BLOG_ENTRY, root })

    const copies = globSync(`${BUILD_FILES_DIRECTORY}/cover-*.webp`, { cwd: join(root, OUT_DIR.CLIENT) })
      .map((file) => ({ file, width: Number(COVER_COPY.exec(file)?.groups?.["width"]) }))
      .toSorted((first, second) => first.width - second.width)
    const sizes = await Promise.all(
      copies.map(async ({ file }) => {
        const { width } = await sharp(join(root, OUT_DIR.CLIENT, file)).metadata()

        return width
      }),
    )
    const [largest = ""] = copies.toReversed().map(({ file }) => join(root, OUT_DIR.CLIENT, file))
    const [serverEntry = ""] = globSync(`${OUT_DIR.SERVER}/blog.*`, { cwd: root })
    const { loadBlogIndex } = loadersSchema.pick({ loadBlogIndex: true }).parse(await import(pathToFileURL(join(root, serverEntry)).href))

    expect(sizes).toStrictEqual([...BLOG_COVER.COPY_WIDTHS, BLOG_COVER.WIDTH])
    expect(copies.map(({ width }) => width)).toStrictEqual(sizes)
    expect(readFileSync(largest)).toStrictEqual(cover)
    expect(globSync(`${OUT_DIR.SERVER}/${BUILD_FILES_DIRECTORY}/*.webp`, { cwd: root })).toStrictEqual([])
    await expect(loadBlogIndex(LOCALE)).resolves.toStrictEqual([
      { imageSrcSet: copies.map(({ file, width }) => `${BASE}${file} ${String(width)}w`).join(", "), locale: LOCALE, title: "Post" },
      { imageSrcSet: "", locale: LOCALE, title: "Post without a cover" },
    ])
  })
})
