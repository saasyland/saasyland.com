import { readBuildOutput } from "@cloudflare/build-output-utils"
import { Transpiler, YAML } from "bun"
import { staticClient } from "fumadocs-core/search/client/orama-static"
import { accessSync, existsSync, globSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import process from "node:process"
import { pathToFileURL } from "node:url"
import * as zod from "zod"

import { CLIENT_DIR, SERVER_DIR, listPrerenderedPages } from "~/src/platform/build-output"
import { readWorker } from "~/src/platform/cloudflare-config"
import { scriptArguments } from "~/src/platform/executables"
import { BUILD_FILES_DIRECTORY } from "~/src/platform/static-files"

import { listChangelogPages } from "~/src/integrations/fumadocs/fumadocs.changelog"
import { BLOG_DIRECTORY, DOCS_DIRECTORY } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { DOCS_PAGES_CHUNK } from "~/src/integrations/fumadocs/fumadocs.indexes.vite"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localeLinks, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { BYTES_PER_KILOBYTE, BYTES_PER_MEBIBYTE } from "~/src/modules/_core/constants/file-size"
import { PAGE_HTML_MAX_KILOBYTES, WORKER_MAX_FILES, WORKER_MAX_MEBIBYTES } from "~/src/modules/_core/constants/performance"
import { ENTRY_PRELOAD_PRIORITY, MODULE_PRELOAD } from "~/src/modules/_core/constants/preload"

import { changelogPagePath } from "~/src/lib/changelog-page"
import { codeUnitOrder } from "~/src/lib/sort-order"

import { REQUEST_RENDERED_ROUTES, ROUTES } from "~/src/routes"

const ASSETS_DIR = join(CLIENT_DIR, BUILD_FILES_DIRECTORY)
const WORKER_ENTRY_MODULE = "// src/server.ts"
const ROUTE_TREE_MODULE = "// src/routeTree.gen.ts"
const CONTENT_MODULE =
  /^\/\/ (?:content\/(?:blog|docs)\/.+\.mdx|\\0virtual:changelog-pages\/.+\.mdx|\\0virtual:content-indexes\/docs-pages-[\w-]+)$/mu
const TEST_WORKER_MODULE = /^\/\/ (?:e2e|src\/platform\/testing)\//mu
const SEARCH_INDEX = /^search-index-(?<locale>[a-zA-Z-]+)-[\da-f]+\.json$/u
const BOOT_CLOSURE_MAX_BYTES = 51_200
const BOOT_CLOSURE_FORBIDDEN_MODULE = /^\/\/ node_modules\/(?<name>@polar-sh\/[^/\n]+|drizzle-orm|resend)\//gmu
const CLIENT_ENTRY_SCRIPT = new RegExp(
  `<script\\b(?=[^>]*\\btype="module")(?=[^>]*\\bsrc="/(?<entry>${BUILD_FILES_DIRECTORY}/[^"]+)")[^>]*>`,
  "u",
)
const MODULE_PRELOAD_HINT = new RegExp(`<link\\b(?=[^>]*\\brel="${MODULE_PRELOAD}")[^>]*>`, "gu")
const ENTRY_HINT_PRIORITY = new RegExp(`\\bfetchpriority="${ENTRY_PRELOAD_PRIORITY}"`, "iu")
const PAGE_MESSAGES_LOADER = /messages\/[^/"`]+\/pages\.[^/"`]+\.json/u
const CHECKOUT_EMBED = /polar-loader-spinner/u
const REPOSITORY_TABLES = /\bbundleBuckets\b/u
const LAZY_REPOSITORY_TABLES = [
  { marker: /\\?"germanTerms\\?":\[/u, module: ".source/repository-facts/glossary.ts" },
  { marker: /\\?"toBuild\\?":\[/u, module: ".source/repository-facts/flows.ts" },
] as const
const POST_EDITOR = /mdxeditor-root-contenteditable/u

const LOCALIZED_PAGES = [
  ROUTES.HOME,
  ROUTES.PRIVACY,
  ROUTES.TERMS,
  ROUTES.REFUNDS,
  ROUTES.LICENCE,
  ROUTES.AFFILIATES,
  ROUTES.OPEN_SOURCE,
  ROUTES.TANSTACK_START,
]
const LOCALE_ALIASES = [...I18N.SUPPORTED_LOCALES.map((locale) => `/${locale.split("-")[0]}`), `/${I18N.DEFAULT_LOCALE}`]

const SEO_LINKS = localeLinks({ origin: "", pathname: ROUTES.HOME })
const CANONICAL_LINKS = SEO_LINKS.filter(({ rel }) => rel === "canonical").length
const ALTERNATE_LINKS = SEO_LINKS.filter(({ rel }) => rel === "alternate").length

interface ContentRoute {
  readonly directory: string
  readonly route: string
  readonly searched: boolean
}

const CONTENT_ROUTES: readonly ContentRoute[] = [
  { directory: DOCS_DIRECTORY, route: ROUTES.DOCS.INDEX, searched: true },
  { directory: BLOG_DIRECTORY, route: ROUTES.BLOG.INDEX, searched: false },
]
const CONTENT_PAGE = /^(?<slug>.*?)(?:(?:^|\/)index)?\.(?<locale>[a-zA-Z-]+)\.mdx$/u
const FRONTMATTER = /^---\r?\n(?<yaml>[\s\S]*?)\r?\n---/u

const environmentSchema = zod.enum([ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION, ENVIRONMENT.TEST])
const contentPageSchema = zod.object({ locale: zod.enum(I18N.SUPPORTED_LOCALES), slug: zod.string() })
const frontmatterSchema = zod.object({ yaml: zod.string() })
const searchIndexSchema = zod.object({ locale: zod.enum(I18N.SUPPORTED_LOCALES) })
const docsPageSchema = zod.object({ pathname: zod.string() })
const docsPagesSchema = zod.object({ default: zod.record(zod.string(), docsPageSchema) })
const publicationSchema = zod.object({ published: zod.boolean().default(true) })
const titleSchema = zod.object({ title: zod.string() })
const workerManifestSchema = zod.object({ mainModule: zod.string() })
const PAGE_RESULT = "page"
const ALL_RESULTS = { limit: Number.MAX_SAFE_INTEGER }

const frontmatterOf = (file: string): unknown => {
  const { yaml } = frontmatterSchema.parse(FRONTMATTER.exec(readFileSync(file, "utf8"))?.groups)

  return YAML.parse(yaml)
}

const isPublished = (file: string): boolean => publicationSchema.parse(frontmatterOf(file)).published

const [environmentArgument] = scriptArguments()
const environment = environmentSchema.parse(environmentArgument)
const { rootConfig, workers } = await readBuildOutput(process.cwd())

if (rootConfig.buildContext.mode !== environment) {
  throw new Error(`The Build Output records the ${String(rootConfig.buildContext.mode)} mode, not ${environment}`)
}

if (workers.default.config.name !== readWorker(environment).name) {
  throw new Error(`The Worker build is ${workers.default.config.name}, not the ${environment} Worker`)
}

accessSync(join(CLIENT_DIR, "index.html"))

for (const locale of I18N.SUPPORTED_LOCALES) {
  for (const pathname of LOCALIZED_PAGES) {
    const localized = localizePathname({ locale, pathname })
    const html = readFileSync(join(CLIENT_DIR, localized, "index.html"), "utf8")

    if (!new RegExp(`<html\\b[^>]*\\blang="${locale}"`, "u").test(html)) {
      throw new Error(`Incorrect document language: ${localized}`)
    }

    const links = [...html.matchAll(/<link\b[^>]*>/gu)].map(([tag]) => tag)
    const canonical = links.filter((tag) => /\brel="canonical"/u.test(tag))
    const alternates = links.filter((tag) => /\brel="alternate"/u.test(tag) && /\bhref[Ll]ang=/u.test(tag))

    if (canonical.length !== CANONICAL_LINKS || alternates.length !== ALTERNATE_LINKS) {
      throw new Error(`Missing or duplicate localized SEO links: ${localized}`)
    }

    const href = /\bhref="(?<url>[^"]+)"/u.exec(canonical[0] ?? "")?.groups?.["url"]

    if (href === undefined || new URL(href).pathname !== localized) {
      throw new Error(`Incorrect canonical URL: ${localized}`)
    }
  }
}

accessSync(join(CLIENT_DIR, "fonts"))

for (const alias of LOCALE_ALIASES) {
  if (existsSync(join(CLIENT_DIR, alias, "index.html"))) {
    throw new Error(`Unexpected prerendered locale alias: ${alias}`)
  }
}

for (const route of REQUEST_RENDERED_ROUTES) {
  const prerendered = globSync("**/index.html", { cwd: join(CLIENT_DIR, route) })

  if (prerendered.length > 0) {
    throw new Error(`Unexpected prerendered page under ${route}, which the Worker renders on each request: ${prerendered.join(", ")}`)
  }
}

const pageSizes = listPrerenderedPages()
  .map((page) => ({ bytes: statSync(join(CLIENT_DIR, page)).size, page }))
  .toSorted((first, second) => second.bytes - first.bytes)
const heavyPages = pageSizes.filter(({ bytes }) => bytes > PAGE_HTML_MAX_KILOBYTES * BYTES_PER_KILOBYTE)

if (heavyPages.length > 0) {
  const heavyPageList = heavyPages.map(({ bytes, page }) => `${page} (${String(bytes)} bytes)`).join(", ")
  throw new Error(
    `Prerendered pages with more HTML than PAGE_HTML_MAX_KILOBYTES: ${heavyPageList}; style a repeated element from its container or paginate the list that grows`,
  )
}

const [heaviestPage] = pageSizes

const pagesWithDependencyHints = listPrerenderedPages().filter((page) => {
  const html = readFileSync(join(CLIENT_DIR, page), "utf8")
  const entry = CLIENT_ENTRY_SCRIPT.exec(html)?.groups?.["entry"]
  const hints = [...html.matchAll(MODULE_PRELOAD_HINT)].map(([tag]) => tag)

  return hints.length !== 1 || !hints.every((hint) => hint.includes(` href="/${String(entry)}"`) && ENTRY_HINT_PRIORITY.test(hint))
})

if (pagesWithDependencyHints.length > 0) {
  throw new Error(
    `Prerendered pages must carry one modulepreload hint, for their entry script at low priority: ${pagesWithDependencyHints.join(", ")}`,
  )
}

for (const { directory, route } of CONTENT_ROUTES) {
  for (const file of globSync("**/*.mdx", { cwd: directory })) {
    const { locale, slug } = contentPageSchema.parse(CONTENT_PAGE.exec(file)?.groups)
    const pathname = localizePathname({ locale, pathname: [route, slug].filter(Boolean).join("/") })

    if (isPublished(join(directory, file)) && !existsSync(join(CLIENT_DIR, pathname, "index.html"))) {
      throw new Error(`Content page was not prerendered, and the deployed Worker cannot render it: ${pathname}`)
    }
  }
}

const recordedPagesOf = async ({ locale, records }: { locale: SupportedLocale; records: RegExp }): Promise<string[]> => {
  const chunks = readdirSync(ASSETS_DIR).filter((name) => records.exec(name)?.groups?.["locale"] === locale)
  const [chunk] = zod
    .tuple([zod.string()], {
      error: () => `Expected one docs page records chunk for ${locale} in ${ASSETS_DIR}, found ${String(chunks.length)}`,
    })
    .parse(chunks)
  const { default: pages } = docsPagesSchema.parse(await import(pathToFileURL(resolve(ASSETS_DIR, chunk)).href))

  return Object.values(pages).map(({ pathname }) => localizePathname({ locale, pathname }))
}

const WORKER_RENDERED_PAGE_LISTS: readonly ((locale: SupportedLocale) => Promise<string[]>)[] = [
  (locale) => recordedPagesOf({ locale, records: DOCS_PAGES_CHUNK }),
  async (locale) => {
    const { pages } = await listChangelogPages({ cwd: process.cwd(), locale })

    return [...pages.keys()].map((page) => localizePathname({ locale, pathname: changelogPagePath(page) }))
  },
]

const workerRenderedPages = await Promise.all(
  I18N.SUPPORTED_LOCALES.flatMap((locale) => WORKER_RENDERED_PAGE_LISTS.map((list) => list(locale))),
)
const workerRenderedDocsPages = workerRenderedPages.flat().filter((pathname) => !existsSync(join(CLIENT_DIR, pathname, "index.html")))

if (workerRenderedDocsPages.length > 0) {
  throw new Error(
    `Docs pages were not prerendered, and the deployed Worker, which holds no docs page records, would answer them with 404: ${workerRenderedDocsPages.join(", ")}`,
  )
}

const clientScripts = readdirSync(ASSETS_DIR).filter((name) => name.endsWith(".js"))

if (clientScripts.length === 0) {
  throw new Error("Missing client JavaScript")
}

const scanner = new Transpiler({ loader: "js" })

for (const file of clientScripts) {
  const { imports } = scanner.scan(readFileSync(join(ASSETS_DIR, file), "utf8"))

  if (imports.some(({ path: specifier }) => specifier === "cloudflare:workers")) {
    throw new Error(`Server-only code in client asset: ${file}`)
  }
}

const importsOf = ({ file, kind }: { readonly file: string; readonly kind: string }): string[] =>
  scanner
    .scan(readFileSync(file, "utf8"))
    .imports.filter((imported) => imported.kind === kind && imported.path.startsWith("."))
    .map(({ path: specifier }) => resolve(dirname(file), specifier))

const staticImportsOf = (file: string): string[] => importsOf({ file, kind: "import-statement" })

const staticClosureOf = (entry: string): string[] => {
  const closure = [entry]

  for (const file of closure) {
    closure.push(...staticImportsOf(file).filter((imported) => !closure.includes(imported)))
  }

  return closure
}

const clientEntry = CLIENT_ENTRY_SCRIPT.exec(readFileSync(join(CLIENT_DIR, "index.html"), "utf8"))?.groups?.["entry"]

if (clientEntry === undefined) {
  throw new Error(`${join(CLIENT_DIR, "index.html")} loads no module script`)
}

const eagerMessages = staticClosureOf(resolve(CLIENT_DIR, clientEntry))
  .filter((file) => PAGE_MESSAGES_LOADER.test(readFileSync(file, "utf8")))
  .map((file) => relative(process.cwd(), file))

if (eagerMessages.length > 0) {
  throw new Error(
    `Every page loads the message loaders of the page namespaces in ${eagerMessages.join(", ")}; import them where a namespace is loaded`,
  )
}

const clientAssets = clientScripts.map((file) => resolve(ASSETS_DIR, file))
const checkoutEmbeds = clientAssets.filter((file) => CHECKOUT_EMBED.test(readFileSync(file, "utf8")))
const [checkoutEmbed] = checkoutEmbeds

if (checkoutEmbed === undefined || checkoutEmbeds.length > 1) {
  throw new Error(`Expected Polar's checkout embed in one client asset, found it in ${String(checkoutEmbeds.length)}`)
}

if (checkoutEmbed === resolve(CLIENT_DIR, clientEntry) || clientAssets.some((file) => staticImportsOf(file).includes(checkoutEmbed))) {
  throw new Error(
    `Pages load Polar's checkout embed in ${relative(process.cwd(), checkoutEmbed)} as their entry script or with a static import; import() it when a buyer starts a checkout`,
  )
}

if (!clientAssets.some((file) => importsOf({ file, kind: "dynamic-import" }).includes(checkoutEmbed))) {
  throw new Error(`No client asset imports Polar's checkout embed in ${relative(process.cwd(), checkoutEmbed)} when a checkout starts`)
}

const repositoryTables = clientAssets.filter((file) => REPOSITORY_TABLES.test(readFileSync(file, "utf8")))

if (repositoryTables.length === 0) {
  throw new Error("No client asset holds the repository tables of .source/repository-facts/tables.ts")
}

const eagerTables = staticClosureOf(resolve(CLIENT_DIR, clientEntry))
  .filter((file) => repositoryTables.includes(file))
  .map((file) => relative(process.cwd(), file))

if (eagerTables.length > 0) {
  throw new Error(
    `Every page loads the repository tables in ${eagerTables.join(", ")}; import .source/repository-facts/tables.ts only where a table is printed`,
  )
}

for (const { marker, module } of LAZY_REPOSITORY_TABLES) {
  const holders = clientAssets.filter((file) => marker.test(readFileSync(file, "utf8")))
  const shared = holders.filter(
    (file) => repositoryTables.includes(file) || clientAssets.some((asset) => staticImportsOf(asset).includes(file)),
  )

  if (holders.length === 0) {
    throw new Error(`No client asset holds the tables of ${module}`)
  }

  if (shared.length > 0) {
    throw new Error(
      `Every docs page loads the tables of ${module} in ${shared.map((file) => relative(process.cwd(), file)).join(", ")}; import() them where a table prints them`,
    )
  }
}

const eagerPostEditors = staticClosureOf(resolve(CLIENT_DIR, clientEntry))
  .filter((file) => POST_EDITOR.test(readFileSync(file, "utf8")))
  .map((file) => relative(process.cwd(), file))

if (eagerPostEditors.length > 0) {
  throw new Error(`Every page loads the blog post editor in ${eagerPostEditors.join(", ")}; load it only on the admin's editor route`)
}

const serverChunks = globSync("**/*.js", { cwd: SERVER_DIR }).map((file) => resolve(SERVER_DIR, file))

const chunkOf = (module: string): string => {
  const chunk = serverChunks.find((file) => readFileSync(file, "utf8").split("\n").includes(module))

  if (chunk === undefined) {
    throw new Error(`No file in ${SERVER_DIR} holds ${module.slice("// ".length)}`)
  }

  return chunk
}

const bytesOf = (files: string[]): number => files.reduce((total, file) => total + statSync(file).size, 0)

const { mainModule } = workerManifestSchema.parse(workers.default.config.manifest)
const applicationEntry = environment === ENVIRONMENT.TEST ? chunkOf(WORKER_ENTRY_MODULE) : resolve(SERVER_DIR, mainModule)

const bootClosure = staticClosureOf(applicationEntry)

const bootBytes = bytesOf(bootClosure)
const bootPackages = new Set(
  bootClosure.flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(BOOT_CLOSURE_FORBIDDEN_MODULE)].map(({ groups }) => groups?.["name"]),
  ),
)

if (bootPackages.size > 0) {
  throw new Error(`The Worker loads ${[...bootPackages].join(", ")} on every cold start; import it where a request needs it`)
}

if (bootBytes > BOOT_CLOSURE_MAX_BYTES) {
  throw new Error(`The Worker loads ${String(bootBytes)} bytes on every cold start, more than BOOT_CLOSURE_MAX_BYTES`)
}

const contentChunks = serverChunks.filter((file) => CONTENT_MODULE.test(readFileSync(file, "utf8")))

if (contentChunks.length > 0) {
  throw new Error(
    `The deployed Worker holds docs, changelog or blog content or the docs page records in ${contentChunks.map((file) => relative(process.cwd(), file)).join(", ")}; it serves those pages prerendered and reads only the docs navigation and the blog indexes`,
  )
}

const testChunks = serverChunks.filter((file) => TEST_WORKER_MODULE.test(readFileSync(file, "utf8")))

if (environment === ENVIRONMENT.TEST && testChunks.length === 0) {
  throw new Error("The test Worker holds no module from e2e/ or src/platform/testing/, so this check no longer recognises one")
}

if (environment !== ENVIRONMENT.TEST && testChunks.length > 0) {
  throw new Error(
    `The ${environment} Worker holds test doubles or /__test/ endpoints in ${testChunks.map((file) => relative(process.cwd(), file)).join(", ")}; only the test Worker may import e2e/ or src/platform/testing/`,
  )
}

const searchIndexes = readdirSync(ASSETS_DIR).flatMap((name) => {
  const groups = SEARCH_INDEX.exec(name)?.groups

  return groups === undefined ? [] : [{ locale: searchIndexSchema.parse(groups).locale, name }]
})

const searchedPage = ({
  contentRoute: { directory, route },
  file,
}: {
  readonly contentRoute: ContentRoute
  readonly file: string
}): string => {
  const { slug } = contentPageSchema.parse(CONTENT_PAGE.exec(file)?.groups)
  const { title } = titleSchema.parse(frontmatterOf(join(directory, file)))

  return `${[route, slug].filter(Boolean).join("/")} ${title}`
}

const verifySearchIndex = async ({
  locale,
  searched,
}: {
  readonly locale: SupportedLocale
  readonly searched: ContentRoute
}): Promise<void> => {
  const indexes = searchIndexes.filter((index) => index.locale === locale)
  const [index] = indexes

  if (index === undefined || indexes.length > 1) {
    throw new Error(`Expected one search index for ${locale} in ${ASSETS_DIR}, found ${String(indexes.length)}`)
  }

  const from = pathToFileURL(resolve(ASSETS_DIR, index.name)).href
  const results = await staticClient({ from, search: ALL_RESULTS }).search("")
  const indexed = results.filter(({ type }) => type === PAGE_RESULT).map(({ content, url }) => `${url} ${content}`)
  const pages = globSync(`**/*.${locale}.mdx`, { cwd: searched.directory }).map((file) => searchedPage({ contentRoute: searched, file }))

  if (indexed.toSorted(codeUnitOrder).join("\n") !== pages.toSorted(codeUnitOrder).join("\n")) {
    throw new Error(
      `The ${locale} search index does not hold exactly the ${String(pages.length)} pages of ${searched.directory} under their ${locale} titles`,
    )
  }
}

await Promise.all(
  CONTENT_ROUTES.filter(({ searched }) => searched).flatMap((route) =>
    I18N.SUPPORTED_LOCALES.map((locale) => verifySearchIndex({ locale, searched: route })),
  ),
)

const serverBytes = bytesOf(serverChunks)

if (serverChunks.length > WORKER_MAX_FILES || serverBytes > WORKER_MAX_MEBIBYTES * BYTES_PER_MEBIBYTE) {
  throw new Error(
    `The deployed Worker has ${String(serverChunks.length)} files and ${String(serverBytes)} bytes, more than WORKER_MAX_FILES or WORKER_MAX_MEBIBYTES; a new isolate holds the source of every module of the Worker`,
  )
}

const routeTreeBytes = bytesOf(staticClosureOf(chunkOf(ROUTE_TREE_MODULE)))

process.stdout.write(
  `Verified the ${environment} Worker deployment config, prerendered locales and content pages, one entry script hint per prerendered page, fonts, client assets, an entry script without the page messages or the repository tables, Polar's checkout embed loaded only when a checkout starts, the ${String(bootBytes)} bytes the Worker loads on a cold start, the ${String(routeTreeBytes)} bytes of the route tree, a heaviest prerendered page of ${String(heaviestPage?.bytes)} bytes in ${String(heaviestPage?.page)}, a Worker of ${String(serverChunks.length)} files and ${String(serverBytes)} bytes without any docs or blog content or docs page records, ${String(testChunks.length)} of them with test doubles or /__test/ endpoints, and one docs search index per locale with every docs page of that locale.\n`,
)
