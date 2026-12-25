import { getWorkerAssetsDir, getWorkerBundleDir, readBuildOutput } from "@cloudflare/build-output-utils"
import { accessSync, existsSync, globSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import process from "node:process"
import { pathToFileURL } from "node:url"
import { type ESTree, Visitor, parseSync } from "vite/rolldown/utils"
import { parse as parseYaml } from "yaml"
import * as zod from "zod"

import { listPrerenderedPages } from "~/src/platform/build-output"
import { readWorker } from "~/src/platform/cloudflare-config"
import { runProgramAsync, scriptArguments } from "~/src/platform/executables"
import { type PageBudgetReport, describeBudgets, verifyPageBudgets } from "~/src/platform/page-budgets"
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
import { openSearchIndex, searchIndex } from "~/src/lib/search-index"
import { codeUnitOrder } from "~/src/lib/sort-order"

import { REQUEST_RENDERED_ROUTES, ROUTES } from "~/src/routes"

const WORKER_ENTRY_MODULE = "// src/server.ts"
const ROUTE_TREE_MODULE = "// src/routeTree.gen.ts"
const CONTENT_MODULE =
  /^\/\/ (?:content\/(?:blog|docs)\/.+\.mdx|\\0virtual:changelog-pages\/.+\.mdx|\\0virtual:content-indexes\/docs-pages-[\w-]+)$/mu
const TEST_WORKER_MODULE = /^\/\/ (?:e2e|src\/platform\/testing)\//mu
const SEARCH_INDEX = /^search-index-(?<locale>[a-zA-Z-]+)-[\da-f]+\.json$/u
export const BOOT_CLOSURE_MAX_BYTES = 51_200
const HEAVY_PACKAGE_MODULE = /^\/\/ node_modules\/(?:\.bun\/[^/\n]+\/node_modules\/)?(?<name>@polar-sh\/[^/\n]+|drizzle-orm|resend)\//gmu
const CLIENT_ENTRY_SCRIPT = new RegExp(
  String.raw`<script\b(?=[^>]*\btype="module")(?=[^>]*\bsrc="/(?<entry>${BUILD_FILES_DIRECTORY}/[^"]+)")[^>]*>`,
  "u",
)
const MODULE_PRELOAD_HINT = new RegExp(String.raw`<link\b(?=[^>]*\brel="${MODULE_PRELOAD}")[^>]*>`, "gu")
const ENTRY_HINT_PRIORITY = new RegExp(String.raw`\bfetchpriority="${ENTRY_PRELOAD_PRIORITY}"`, "iu")
const CANONICAL_HREF = /\bhref="(?<url>[^"]+)"/u
const PAGE_MESSAGES_LOADER = /messages\/[^/"`]+\/pages\.[^/"`]+\.json/u
const CHECKOUT_EMBED = /polar-loader-spinner/u
const REPOSITORY_TABLES = /\bbundleBuckets\b/u
const LAZY_REPOSITORY_TABLES = [
  { marker: /\\?"germanTerms\\?":\[/u, module: ".source/repository-facts/glossary.ts" },
  { marker: /\\?"toBuild\\?":\[/u, module: ".source/repository-facts/flows.ts" },
] as const
const POST_EDITOR = /mdxeditor-root-contenteditable/u
const SERVER_ONLY_MODULE = "cloudflare:workers"

export const LOCALIZED_PAGES = [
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

export const IMPORT_KIND = { DYNAMIC: "dynamic-import", STATIC: "import-statement" } as const

type ImportKind = (typeof IMPORT_KIND)[keyof typeof IMPORT_KIND]

interface ImportRecord {
  readonly kind: ImportKind
  readonly path: string
}

type Scans = Map<string, readonly ImportRecord[]>

interface Build {
  readonly assets: string
  readonly client: string
  readonly environment: zod.infer<typeof environmentSchema>
  readonly root: string
  readonly scans: Scans
  readonly server: string
}

const frontmatterOf = (file: string): unknown => {
  const { yaml } = frontmatterSchema.parse(FRONTMATTER.exec(readFileSync(file, "utf8"))?.groups)

  return parseYaml(yaml)
}

const isPublished = (file: string): boolean => publicationSchema.parse(frontmatterOf(file)).published

const staticSpecifiers = (source: ESTree.Expression): string[] => {
  if (source.type === "Literal") {
    return [source.value].filter((value) => typeof value === "string")
  }

  if (source.type === "TemplateLiteral" && source.expressions.length === 0) {
    return source.quasis.map(({ value }) => value.cooked).filter((cooked) => typeof cooked === "string")
  }

  return []
}

export const scanImports = ({ code, file }: { code: string; file: string }): ImportRecord[] => {
  const { errors, program } = parseSync(file, code)

  if (errors.length > 0) {
    throw new Error(`${file} does not parse, so its imports cannot be scanned: ${errors.map(({ message }) => message).join("; ")}`)
  }

  const statements: ImportRecord[] = []
  const expressions: ImportRecord[] = []
  const statement = ({ source }: { source: ESTree.StringLiteral | null }): void => {
    if (source) {
      statements.push({ kind: IMPORT_KIND.STATIC, path: source.value })
    }
  }

  new Visitor({
    ExportAllDeclaration: statement,
    ExportNamedDeclaration: statement,
    ImportDeclaration: statement,

    ImportExpression: ({ source }) => {
      expressions.push(...staticSpecifiers(source).map((path) => ({ kind: IMPORT_KIND.DYNAMIC, path })))
    },
  }).visit(program)

  return [...statements, ...expressions]
}

const importsOf = ({ file, scans }: { file: string; scans: Scans }): readonly ImportRecord[] => {
  const imports = scans.get(file) ?? scanImports({ code: readFileSync(file, "utf8"), file })

  scans.set(file, imports)

  return imports
}

const relativeImportsOf = ({ file, kind, scans }: { file: string; kind: ImportKind; scans: Scans }): string[] =>
  importsOf({ file, scans })
    .filter((imported) => imported.kind === kind && imported.path.startsWith("."))
    .map(({ path: specifier }) => resolve(dirname(file), specifier))

const staticImportsOf = ({ file, scans }: { file: string; scans: Scans }): string[] =>
  relativeImportsOf({ file, kind: IMPORT_KIND.STATIC, scans })

const staticClosureOf = ({ entry, scans }: { entry: string; scans: Scans }): string[] => {
  const closure = [entry]

  for (const file of closure) {
    closure.push(...staticImportsOf({ file, scans }).filter((imported) => !closure.includes(imported)))
  }

  return closure
}

const bytesOf = (files: readonly string[]): number => files.reduce((total, file) => total + statSync(file).size, 0)

const verifyBuildOutput = async ({ environment, root }: Pick<Build, "environment" | "root">): Promise<unknown> => {
  const { rootConfig, workers } = await readBuildOutput(root)

  if (rootConfig.buildContext.mode !== environment) {
    throw new Error(`The Build Output records the ${String(rootConfig.buildContext.mode)} mode, not ${environment}`)
  }

  if (workers.default.config.name === readWorker(environment).name) {
    return workers.default.config.manifest
  }

  throw new Error(`The Worker build is ${workers.default.config.name}, not the ${environment} Worker`)
}

const verifyLocalizedPages = ({ client }: Build): void => {
  accessSync(join(client, "index.html"))

  for (const locale of I18N.SUPPORTED_LOCALES) {
    for (const pathname of LOCALIZED_PAGES) {
      const localized = localizePathname({ locale, pathname })
      const html = readFileSync(join(client, localized, "index.html"), "utf8")

      if (!new RegExp(String.raw`<html\b[^>]*\blang="${locale}"`, "u").test(html)) {
        throw new Error(`Incorrect document language: ${localized}`)
      }

      const links = [...html.matchAll(/<link\b[^>]*>/gu)].map(([tag]) => tag)
      const canonical = links.filter((tag) => /\brel="canonical"/u.test(tag))
      const alternates = links.filter((tag) => /\brel="alternate"/u.test(tag) && /\bhref[Ll]ang=/u.test(tag))

      if (canonical.length !== CANONICAL_LINKS || alternates.length !== ALTERNATE_LINKS) {
        throw new Error(`Missing or duplicate localized SEO links: ${localized}`)
      }

      const [href] = canonical.map((tag) => CANONICAL_HREF.exec(tag)?.groups?.["url"])

      if (href === undefined || new URL(href).pathname !== localized) {
        throw new Error(`Incorrect canonical URL: ${localized}`)
      }
    }
  }
}

const verifyPrerenderedRoutes = ({ client }: Build): void => {
  accessSync(join(client, "fonts"))

  for (const alias of LOCALE_ALIASES) {
    if (existsSync(join(client, alias, "index.html"))) {
      throw new Error(`Unexpected prerendered locale alias: ${alias}`)
    }
  }

  for (const route of REQUEST_RENDERED_ROUTES) {
    const prerendered = globSync("**/index.html", { cwd: join(client, route) })

    if (prerendered.length > 0) {
      throw new Error(`Unexpected prerendered page under ${route}, which the Worker renders on each request: ${prerendered.join(", ")}`)
    }
  }
}

interface PageSize {
  readonly bytes: number
  readonly page: string
}

const heaviestPageOf = ({ client }: Build): PageSize | undefined => {
  const pageSizes = listPrerenderedPages(client)
    .map((page) => ({ bytes: statSync(join(client, page)).size, page }))
    .toSorted((first, second) => second.bytes - first.bytes)
  const heavyPages = pageSizes.filter(({ bytes }) => bytes > PAGE_HTML_MAX_KILOBYTES * BYTES_PER_KILOBYTE)

  if (heavyPages.length > 0) {
    const heavyPageList = heavyPages.map(({ bytes, page }) => `${page} (${String(bytes)} bytes)`).join(", ")
    throw new Error(
      `Prerendered pages with more HTML than PAGE_HTML_MAX_KILOBYTES: ${heavyPageList}; style a repeated element from its container or paginate the list that grows`,
    )
  }

  const [heaviestPage] = pageSizes

  return heaviestPage
}

const verifyEntryHints = ({ client }: Build): void => {
  const pagesWithDependencyHints = listPrerenderedPages(client).filter((page) => {
    const html = readFileSync(join(client, page), "utf8")
    const entry = CLIENT_ENTRY_SCRIPT.exec(html)?.groups?.["entry"]
    const hints = [...html.matchAll(MODULE_PRELOAD_HINT)].map(([tag]) => tag)

    return hints.length !== 1 || !hints.every((hint) => hint.includes(` href="/${String(entry)}"`) && ENTRY_HINT_PRIORITY.test(hint))
  })

  if (pagesWithDependencyHints.length > 0) {
    throw new Error(
      `Prerendered pages must carry one modulepreload hint, for their entry script at low priority: ${pagesWithDependencyHints.join(", ")}`,
    )
  }
}

const verifyContentPages = ({ client, root }: Build): void => {
  for (const { directory, route } of CONTENT_ROUTES) {
    for (const file of globSync("**/*.mdx", { cwd: join(root, directory) })) {
      const { locale, slug } = contentPageSchema.parse(CONTENT_PAGE.exec(file)?.groups)
      const pathname = localizePathname({ locale, pathname: [route, slug].filter(Boolean).join("/") })

      if (isPublished(join(root, directory, file)) && !existsSync(join(client, pathname, "index.html"))) {
        throw new Error(`Content page was not prerendered, and the deployed Worker cannot render it: ${pathname}`)
      }
    }
  }
}

interface LocaleBuild extends Pick<Build, "assets" | "root"> {
  readonly locale: SupportedLocale
}

const recordedPagesOf = async ({ assets, locale, records, root }: LocaleBuild & { records: RegExp }): Promise<string[]> => {
  const chunks = readdirSync(assets).filter((name) => records.exec(name)?.groups?.["locale"] === locale)
  const [chunk] = zod
    .tuple([zod.string()], {
      error: () => `Expected one docs page records chunk for ${locale} in ${relative(root, assets)}, found ${String(chunks.length)}`,
    })
    .parse(chunks)
  const { default: pages } = docsPagesSchema.parse(await import(pathToFileURL(resolve(assets, chunk)).href))

  return Object.values(pages).map(({ pathname }) => localizePathname({ locale, pathname }))
}

const WORKER_RENDERED_PAGE_LISTS: readonly ((build: LocaleBuild) => Promise<string[]>)[] = [
  (build) => recordedPagesOf({ ...build, records: DOCS_PAGES_CHUNK }),
  async ({ locale, root }) => {
    const { pages } = await listChangelogPages({ cwd: root, locale })

    return [...pages.keys()].map((page) => localizePathname({ locale, pathname: changelogPagePath(page) }))
  },
]

const verifyWorkerRenderedPages = async ({ assets, client, root }: Build): Promise<void> => {
  const workerRenderedPages = await Promise.all(
    I18N.SUPPORTED_LOCALES.flatMap((locale) => WORKER_RENDERED_PAGE_LISTS.map((list) => list({ assets, locale, root }))),
  )
  const workerRenderedDocsPages = workerRenderedPages.flat().filter((pathname) => !existsSync(join(client, pathname, "index.html")))

  if (workerRenderedDocsPages.length > 0) {
    throw new Error(
      `Docs pages were not prerendered, and the deployed Worker, which holds no docs page records, would answer them with 404: ${workerRenderedDocsPages.join(", ")}`,
    )
  }
}

const clientEntryOf = ({ client, root }: Build): string => {
  const index = join(client, "index.html")
  const clientEntry = CLIENT_ENTRY_SCRIPT.exec(readFileSync(index, "utf8"))?.groups?.["entry"]

  if (clientEntry === undefined) {
    throw new Error(`${relative(root, index)} loads no module script`)
  }

  return resolve(client, clientEntry)
}

const holdersOf = ({ files, pattern }: { files: readonly string[]; pattern: RegExp }): string[] =>
  files.filter((file) => pattern.test(readFileSync(file, "utf8")))

interface ClientAssets {
  readonly build: Build
  readonly clientAssets: readonly string[]
  readonly entry: string
}

const verifyCheckoutEmbed = ({ build: { root, scans }, clientAssets, entry }: ClientAssets): void => {
  const checkoutEmbeds = holdersOf({ files: clientAssets, pattern: CHECKOUT_EMBED })
  const [checkoutEmbed] = checkoutEmbeds

  if (checkoutEmbed === undefined || checkoutEmbeds.length > 1) {
    throw new Error(`Expected Polar's checkout embed in one client asset, found it in ${String(checkoutEmbeds.length)}`)
  }

  if (checkoutEmbed === entry || clientAssets.some((file) => staticImportsOf({ file, scans }).includes(checkoutEmbed))) {
    throw new Error(
      `Pages load Polar's checkout embed in ${relative(root, checkoutEmbed)} as their entry script or with a static import; import() it when a buyer starts a checkout`,
    )
  }

  if (clientAssets.some((file) => relativeImportsOf({ file, kind: IMPORT_KIND.DYNAMIC, scans }).includes(checkoutEmbed))) {
    return
  }

  throw new Error(`No client asset imports Polar's checkout embed in ${relative(root, checkoutEmbed)} when a checkout starts`)
}

const verifyRepositoryTables = ({ build: { root, scans }, clientAssets, entry }: ClientAssets): void => {
  const repositoryTables = holdersOf({ files: clientAssets, pattern: REPOSITORY_TABLES })

  if (repositoryTables.length === 0) {
    throw new Error("No client asset holds the repository tables of .source/repository-facts/tables.ts")
  }

  const eagerTables = staticClosureOf({ entry, scans })
    .filter((file) => repositoryTables.includes(file))
    .map((file) => relative(root, file))

  if (eagerTables.length > 0) {
    throw new Error(
      `Every page loads the repository tables in ${eagerTables.join(", ")}; import .source/repository-facts/tables.ts only where a table is printed`,
    )
  }

  for (const { marker, module } of LAZY_REPOSITORY_TABLES) {
    const holders = holdersOf({ files: clientAssets, pattern: marker })
    const shared = holders.filter(
      (file) => repositoryTables.includes(file) || clientAssets.some((asset) => staticImportsOf({ file: asset, scans }).includes(file)),
    )

    if (holders.length === 0) {
      throw new Error(`No client asset holds the tables of ${module}`)
    }

    if (shared.length > 0) {
      throw new Error(
        `Every docs page loads the tables of ${module} in ${shared.map((file) => relative(root, file)).join(", ")}; import() them where a table prints them`,
      )
    }
  }
}

const verifyClientAssets = (build: Build): void => {
  const clientScripts = readdirSync(build.assets).filter((name) => name.endsWith(".js"))

  for (const file of clientScripts) {
    if (importsOf({ file: join(build.assets, file), scans: build.scans }).some(({ path: specifier }) => specifier === SERVER_ONLY_MODULE)) {
      throw new Error(`Server-only code in client asset: ${file}`)
    }
  }

  const entry = clientEntryOf(build)
  const eagerMessages = holdersOf({ files: staticClosureOf({ entry, scans: build.scans }), pattern: PAGE_MESSAGES_LOADER }).map((file) =>
    relative(build.root, file),
  )

  if (eagerMessages.length > 0) {
    throw new Error(
      `Every page loads the message loaders of the page namespaces in ${eagerMessages.join(", ")}; import them where a namespace is loaded`,
    )
  }

  const clientAssets = clientScripts.map((file) => resolve(build.assets, file))

  verifyCheckoutEmbed({ build, clientAssets, entry })
  verifyRepositoryTables({ build, clientAssets, entry })

  const eagerPostEditors = holdersOf({ files: staticClosureOf({ entry, scans: build.scans }), pattern: POST_EDITOR }).map((file) =>
    relative(build.root, file),
  )

  if (eagerPostEditors.length > 0) {
    throw new Error(`Every page loads the blog post editor in ${eagerPostEditors.join(", ")}; load it only on the admin's editor route`)
  }
}

const chunkOf = ({
  module,
  root,
  server,
  serverChunks,
}: Pick<Build, "root" | "server"> & { module: string; serverChunks: readonly string[] }): string => {
  const chunk = serverChunks.find((file) => readFileSync(file, "utf8").split("\n").includes(module))

  if (chunk === undefined) {
    throw new Error(`No file in ${relative(root, server)} holds ${module.slice("// ".length)}`)
  }

  return chunk
}

const applicationEntryOf = ({
  build,
  manifest,
  serverChunks,
}: {
  build: Build
  manifest: unknown
  serverChunks: readonly string[]
}): string => {
  const { mainModule } = workerManifestSchema.parse(manifest)

  if (build.environment === ENVIRONMENT.TEST) {
    return chunkOf({ ...build, module: WORKER_ENTRY_MODULE, serverChunks })
  }

  return resolve(build.server, mainModule)
}

const heavyPackagesOf = (files: readonly string[]) =>
  new Set(files.flatMap((file) => Array.from(readFileSync(file, "utf8").matchAll(HEAVY_PACKAGE_MODULE), ({ groups }) => groups?.["name"])))

const verifyBootClosure = ({ entry, scans, serverChunks }: { entry: string; scans: Scans; serverChunks: readonly string[] }): number => {
  if (heavyPackagesOf(serverChunks).size === 0) {
    throw new Error("The Worker holds no module of drizzle-orm, @polar-sh or resend, so this check no longer recognises one")
  }

  const bootClosure = staticClosureOf({ entry, scans })
  const bootBytes = bytesOf(bootClosure)
  const bootPackages = heavyPackagesOf(bootClosure)

  if (bootPackages.size > 0) {
    throw new Error(`The Worker loads ${[...bootPackages].join(", ")} on every cold start; import it where a request needs it`)
  }

  if (bootBytes > BOOT_CLOSURE_MAX_BYTES) {
    throw new Error(`The Worker loads ${String(bootBytes)} bytes on every cold start, more than BOOT_CLOSURE_MAX_BYTES`)
  }

  return bootBytes
}

const verifyWorkerModules = ({
  environment,
  root,
  serverChunks,
}: Pick<Build, "environment" | "root"> & { serverChunks: readonly string[] }): number => {
  const contentChunks = holdersOf({ files: serverChunks, pattern: CONTENT_MODULE })

  if (contentChunks.length > 0) {
    throw new Error(
      `The deployed Worker holds docs, changelog or blog content or the docs page records in ${contentChunks.map((file) => relative(root, file)).join(", ")}; it serves those pages prerendered and reads only the docs navigation and the blog indexes`,
    )
  }

  const testChunks = holdersOf({ files: serverChunks, pattern: TEST_WORKER_MODULE })

  if (environment === ENVIRONMENT.TEST && testChunks.length === 0) {
    throw new Error("The test Worker holds no module from e2e/ or src/platform/testing/, so this check no longer recognises one")
  }

  if (environment !== ENVIRONMENT.TEST && testChunks.length > 0) {
    throw new Error(
      `The ${environment} Worker holds test doubles or /__test/ endpoints in ${testChunks.map((file) => relative(root, file)).join(", ")}; only the test Worker may import e2e/ or src/platform/testing/`,
    )
  }

  return testChunks.length
}

const verifyWorkerSize = (serverChunks: readonly string[]): number => {
  const serverBytes = bytesOf(serverChunks)

  if (serverChunks.length > WORKER_MAX_FILES || serverBytes > WORKER_MAX_MEBIBYTES * BYTES_PER_MEBIBYTE) {
    throw new Error(
      `The deployed Worker has ${String(serverChunks.length)} files and ${String(serverBytes)} bytes, more than WORKER_MAX_FILES or WORKER_MAX_MEBIBYTES; a new isolate holds the source of every module of the Worker`,
    )
  }

  return serverBytes
}

const searchedPage = ({ file, root, searched }: { file: string; root: string; searched: ContentRoute }): string => {
  const { slug } = contentPageSchema.parse(CONTENT_PAGE.exec(file)?.groups)
  const { title } = titleSchema.parse(frontmatterOf(join(root, searched.directory, file)))

  return `${[searched.route, slug].filter(Boolean).join("/")} ${title}`
}

interface SearchIndex {
  readonly locale: SupportedLocale
  readonly name: string
}

const verifySearchIndex = async ({
  assets,
  locale,
  root,
  searched,
  searchIndexes,
}: Pick<Build, "assets" | "root"> & {
  locale: SupportedLocale
  searched: ContentRoute
  searchIndexes: readonly SearchIndex[]
}): Promise<void> => {
  const indexes = searchIndexes.filter((index) => index.locale === locale)
  const [index] = indexes

  if (!index || indexes.length > 1) {
    throw new Error(`Expected one search index for ${locale} in ${relative(root, assets)}, found ${String(indexes.length)}`)
  }

  const exported: unknown = JSON.parse(readFileSync(join(assets, index.name), "utf8"))
  const results = await searchIndex({ index: openSearchIndex(exported), limit: Number.MAX_SAFE_INTEGER, query: "" })
  const indexed = results.filter(({ type }) => type === PAGE_RESULT).map(({ content, url }) => `${url} ${content}`)
  const pages = globSync(`**/*.${locale}.mdx`, { cwd: join(root, searched.directory) }).map((file) =>
    searchedPage({ file, root, searched }),
  )

  if (indexed.toSorted(codeUnitOrder).join("\n") === pages.toSorted(codeUnitOrder).join("\n")) {
    return
  }

  throw new Error(
    `The ${locale} search index does not hold exactly the ${String(pages.length)} pages of ${searched.directory} under their ${locale} titles`,
  )
}

const verifySearchIndexes = async ({ assets, root }: Build): Promise<void> => {
  const searchIndexes = readdirSync(assets).flatMap((name) => {
    const groups = SEARCH_INDEX.exec(name)?.groups

    return groups ? [{ locale: searchIndexSchema.parse(groups).locale, name }] : []
  })

  await Promise.all(
    CONTENT_ROUTES.filter(({ searched }) => searched).flatMap((searched) =>
      I18N.SUPPORTED_LOCALES.map((locale) => verifySearchIndex({ assets, locale, root, searchIndexes, searched })),
    ),
  )
}

const verifyPrerenderedPages = (build: Build): { budgetedPages: PageBudgetReport; heaviestPage: PageSize | undefined } => {
  verifyLocalizedPages(build)
  verifyPrerenderedRoutes(build)

  const heaviestPage = heaviestPageOf(build)

  verifyEntryHints(build)

  return { budgetedPages: verifyPageBudgets(build.client), heaviestPage }
}

export const verifyBuild = async (root = process.cwd()): Promise<void> => {
  const [environmentArgument] = scriptArguments()
  const environment = environmentSchema.parse(environmentArgument)
  const client = getWorkerAssetsDir(root)
  const build: Build = {
    assets: join(client, BUILD_FILES_DIRECTORY),
    client,
    environment,
    root,
    scans: new Map(),
    server: getWorkerBundleDir(root),
  }
  const manifest = await verifyBuildOutput(build)

  const { budgetedPages, heaviestPage } = verifyPrerenderedPages(build)

  verifyContentPages(build)
  await verifyWorkerRenderedPages(build)
  verifyClientAssets(build)

  const serverChunks = globSync("**/*.js", { cwd: build.server }).map((file) => resolve(build.server, file))
  const bootBytes = verifyBootClosure({
    entry: applicationEntryOf({ build, manifest, serverChunks }),
    scans: build.scans,
    serverChunks,
  })
  const testChunks = verifyWorkerModules({ ...build, serverChunks })

  await verifySearchIndexes(build)

  const serverBytes = verifyWorkerSize(serverChunks)
  const routeTree = chunkOf({ ...build, module: ROUTE_TREE_MODULE, serverChunks })
  const routeTreeBytes = bytesOf(staticClosureOf({ entry: routeTree, scans: build.scans }))

  process.stdout.write(
    `Verified the ${environment} Worker deployment config, prerendered locales and content pages, one entry script hint per prerendered page, fonts, client assets, an entry script without the page messages or the repository tables, Polar's checkout embed loaded only when a checkout starts, the ${String(bootBytes)} bytes the Worker loads on a cold start, the ${String(routeTreeBytes)} bytes of the route tree, a heaviest prerendered page of ${String(heaviestPage?.bytes)} bytes in ${String(heaviestPage?.page)}, ${String(budgetedPages.pages)} prerendered pages within the budgets of their kind (${describeBudgets(budgetedPages)}), a Worker of ${String(serverChunks.length)} files and ${String(serverBytes)} bytes without any docs or blog content or docs page records, ${String(testChunks)} of them with test doubles or /__test/ endpoints, and one docs search index per locale with every docs page of that locale.\n`,
  )
}

await runProgramAsync({ main: verifyBuild, meta: import.meta })
