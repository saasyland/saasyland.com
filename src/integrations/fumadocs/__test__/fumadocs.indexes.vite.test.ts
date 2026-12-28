import { existsSync, globSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { pathToFileURL } from "node:url"
import sharp from "sharp"
import { createBuilder, createServer } from "vite-plus"
import { describe, expect, it, onTestFinished } from "vite-plus/test"

import { contentIndexes } from "~/src/integrations/fumadocs/fumadocs.indexes.vite"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { HTTP } from "~/src/modules/_core/constants/http"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { listenLocally } from "~/src/lib/testing/lib/local-http-server"

const MODULE = "virtual:content-indexes"
const SEARCH_MODULE = "virtual:docs-search"
const LOCALES_FILE = "content/locales.json"
const DOCS_PAGE = "content/docs/index.en-US.mdx"
const LOCALES = [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.DE_DE]
const ADDED_LOCALE = I18N.SUPPORTED_LOCALE.FR_FR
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
    const indexes = testingZodSchemas.contentLoaders.parse(await server.ssrLoadModule(MODULE))

    await expect(indexes.loadDocsIndex(I18N.SUPPORTED_LOCALE.EN_US)).resolves.toStrictEqual({ tree: { name: I18N.SUPPORTED_LOCALE.EN_US } })
    await expect(indexes.loadDocsPages(I18N.SUPPORTED_LOCALE.DE_DE)).resolves.toStrictEqual({ [I18N.SUPPORTED_LOCALE.DE_DE]: "Page" })
    await expect(indexes.loadBlogIndex(I18N.SUPPORTED_LOCALE.EN_US)).resolves.toStrictEqual([
      { imageSrcSet: "", locale: I18N.SUPPORTED_LOCALE.EN_US, title: "Post" },
      { imageSrcSet: "", locale: I18N.SUPPORTED_LOCALE.EN_US, title: "Post without a cover" },
    ])
  })

  it("are built once, when a module first asks for them, not when the dev server starts", async () => {
    const { root, server } = await serve({ middlewareMode: true })

    expect(existsSync(join(root, BUILDS_FILE))).toBe(false)

    await testingZodSchemas.contentLoaders.parse(await server.ssrLoadModule(MODULE)).loadDocsIndex(I18N.SUPPORTED_LOCALE.EN_US)
    await server.ssrLoadModule(SEARCH_MODULE)

    expect(readFileSync(join(root, BUILDS_FILE), "utf8")).toBe(BUILT)
  })

  it("refuse a locale the content has no index for, and leave every other module to the other plugins", async () => {
    const { server } = await serve()
    const { pluginContainer } = server.environments.ssr

    await expect(pluginContainer.load(`\0${MODULE}/docs-index-${UNKNOWN_LOCALE}`)).rejects.toThrow(
      `No content index for the locale ${UNKNOWN_LOCALE}`,
    )
    await expect(pluginContainer.load(`\0${MODULE}/search-${I18N.SUPPORTED_LOCALE.EN_US}`)).rejects.toThrow(
      "No content index for the locale undefined",
    )
    await expect(pluginContainer.resolveId(`${MODULE}x`)).resolves.toBeNull()
  })
})

describe("the docs search in development", () => {
  it("points each locale at the dev server, which answers with the locale's undated search index", async () => {
    const { request, server } = await serve()
    const { SEARCH_INDEXES } = testingZodSchemas.searchIndexes.parse(await server.ssrLoadModule(SEARCH_MODULE))

    expect(SEARCH_INDEXES).toStrictEqual({
      [I18N.SUPPORTED_LOCALE.EN_US]: `${SEARCH_ROUTE}${I18N.SUPPORTED_LOCALE.EN_US}.json`,
      [I18N.SUPPORTED_LOCALE.DE_DE]: `${SEARCH_ROUTE}${I18N.SUPPORTED_LOCALE.DE_DE}.json`,
    })
    await expect(request(`${SEARCH_ROUTE}${I18N.SUPPORTED_LOCALE.EN_US}.json`)).resolves.toStrictEqual({
      body: JSON.stringify({ dated: false, locale: I18N.SUPPORTED_LOCALE.EN_US }),
      status: HTTP.STATUS.OK,
      type: HTTP.CONTENT_TYPE.JSON,
    })
  })

  it("passes a request for a locale without content, or for another file, to the dev server's error handler", async () => {
    const { request } = await serve()

    await expect(request(`${SEARCH_ROUTE}${UNKNOWN_LOCALE}.json`)).resolves.toMatchObject({ status: HTTP.STATUS.INTERNAL_SERVER_ERROR })
    await expect(request("/@content-indexes/other.json")).resolves.toMatchObject({ status: HTTP.STATUS.INTERNAL_SERVER_ERROR })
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

    const [searchIndex = ""] = globSync(`${STATIC_FILES.DIRECTORY.BUILD}/search-index-${I18N.SUPPORTED_LOCALE.EN_US}-*.json`, {
      cwd: join(root, OUT_DIR.CLIENT),
    })

    expect(readFileSync(join(root, OUT_DIR.CLIENT, searchIndex), "utf8")).toBe(
      JSON.stringify({ dated: true, locale: I18N.SUPPORTED_LOCALE.EN_US }),
    )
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
    const cover = await sharp({ create: { background: "#101820", channels: 3, height: BLOG.COVER.HEIGHT, width: BLOG.COVER.WIDTH } })
      .webp()
      .toBuffer()
    mkdirSync(dirname(join(root, "public", COVER)), { recursive: true })
    writeFileSync(join(root, "public", COVER), cover)

    await build({ entry: BLOG_ENTRY, root })

    const copies = globSync(`${STATIC_FILES.DIRECTORY.BUILD}/cover-*.webp`, { cwd: join(root, OUT_DIR.CLIENT) })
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
    const { loadBlogIndex } = testingZodSchemas.blogLoader.parse(await import(pathToFileURL(join(root, serverEntry)).href))

    expect(sizes).toStrictEqual([...BLOG.COVER.COPY_WIDTHS, BLOG.COVER.WIDTH])
    expect(copies.map(({ width }) => width)).toStrictEqual(sizes)
    expect(readFileSync(largest)).toStrictEqual(cover)
    expect(globSync(`${OUT_DIR.SERVER}/${STATIC_FILES.DIRECTORY.BUILD}/*.webp`, { cwd: root })).toStrictEqual([])
    await expect(loadBlogIndex(I18N.SUPPORTED_LOCALE.EN_US)).resolves.toStrictEqual([
      {
        imageSrcSet: copies.map(({ file, width }) => `${BASE}${file} ${width}w`).join(", "),
        locale: I18N.SUPPORTED_LOCALE.EN_US,
        title: "Post",
      },
      { imageSrcSet: "", locale: I18N.SUPPORTED_LOCALE.EN_US, title: "Post without a cover" },
    ])
  })
})
