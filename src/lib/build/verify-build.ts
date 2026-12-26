import { getWorkerAssetsDir, getWorkerBundleDir, readBuildOutput } from "@cloudflare/build-output-utils"
import { accessSync, existsSync, globSync, readFileSync, readdirSync, statSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import process from "node:process"
import { type ESTree, Visitor, parseSync } from "vite/rolldown/utils"
import * as zod from "zod"

import { readWorker } from "~/src/integrations/cloudflare-workers/workers.config"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localeLinks, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { BYTES_PER_KILOBYTE, BYTES_PER_MEBIBYTE } from "~/src/modules/_core/constants/file-size"
import { PAGE_HTML_MAX_KILOBYTES, WORKER_MAX_FILES, WORKER_MAX_MEBIBYTES } from "~/src/modules/_core/constants/performance"
import { ENTRY_PRELOAD_PRIORITY, MODULE_PRELOAD } from "~/src/modules/_core/constants/preload"
import { BUILD_FILES_DIRECTORY } from "~/src/modules/_core/constants/static-files"

import { listPrerenderedPages } from "~/src/lib/build/build-output"
import { closureOf } from "~/src/lib/build/import-closure"
import { type PageBudgetReport, describeBudgets, verifyPageBudgets } from "~/src/lib/build/page-budgets"
import { verifyContent } from "~/src/lib/build/verify-content"
import { verifyWorkerPages } from "~/src/lib/build/verify-worker-pages"
import { runProgramAsync, scriptArguments } from "~/src/lib/programs/executables"

import { REQUEST_RENDERED_ROUTES, ROUTES } from "~/src/routes"

const WORKER_ENTRY_MODULE = "// src/server.ts"
const ROUTE_TREE_MODULE = "// src/routeTree.gen.ts"
const CONTENT_MODULE =
  /^\/\/ (?:content\/(?:blog|docs)\/.+\.mdx|\\0virtual:changelog-pages\/.+\.mdx|\\0virtual:content-indexes\/docs-pages-[\w-]+)$/mu
const TEST_WORKER_MODULE = /^\/\/ (?:e2e|src\/lib\/testing)\//mu
export const BOOT_CLOSURE_MAX_BYTES = 1_600_000
const HEAVY_PACKAGE_MODULE = /^\/\/ node_modules\/(?:\.bun\/[^/\n]+\/node_modules\/)?(?<name>drizzle-orm|resend)\//gmu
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
const LOCALE_ALIASES = [...I18N.SUPPORTED_LOCALES.map((locale) => `/${new Intl.Locale(locale).language}`), `/${I18N.DEFAULT_LOCALE}`]

const SEO_LINKS = localeLinks({ origin: "", pathname: ROUTES.HOME })
const CANONICAL_LINKS = SEO_LINKS.filter(({ rel }) => rel === "canonical").length
const ALTERNATE_LINKS = SEO_LINKS.filter(({ rel }) => rel === "alternate").length

const environmentSchema = zod.enum([ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION, ENVIRONMENT.TEST])
const workerManifestSchema = zod.object({ mainModule: zod.string() })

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

const refuseAny = ({
  found,
  message,
}: {
  readonly found: ReadonlySet<string | undefined> | readonly string[]
  readonly message: (found: string) => string
}): void => {
  const listed = [...found]
  if (listed.length === 0) {
    return
  }

  throw new Error(message(listed.join(", ")))
}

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

  const [error] = errors
  if (error) {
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
    .map(({ path }) => resolve(dirname(file), path))

const staticImportsOf = ({ file, scans }: { file: string; scans: Scans }): string[] =>
  relativeImportsOf({ file, kind: IMPORT_KIND.STATIC, scans })

const staticClosureOf = ({ entry, scans }: { entry: string; scans: Scans }): string[] => [
  ...closureOf({ entries: [entry], importsOf: (file) => staticImportsOf({ file, scans }) }),
]

const bytesOf = (files: readonly string[]): number => files.reduce((total, file) => total + statSync(file).size, 0)

const verifyBuildOutput = async ({ environment, root }: Pick<Build, "environment" | "root">): Promise<string> => {
  const { rootConfig, workers } = await readBuildOutput(root)

  if (rootConfig.buildContext.mode !== environment) {
    throw new Error(`The Build Output records the ${rootConfig.buildContext.mode} mode, not ${environment}`)
  }

  if (workers.default.config.name === readWorker(environment).name) {
    return workerManifestSchema.parse(workers.default.config.manifest).mainModule
  }

  throw new Error(`The Worker build is ${workers.default.config.name}, not the ${environment} Worker`)
}

const localizedPageProblems = ({ html, locale, localized }: { html: string; locale: SupportedLocale; localized: string }): string[] => {
  const links = [...html.matchAll(/<link\b[^>]*>/gu)].map(([tag]) => tag)
  const canonical = links.filter((tag) => /\brel="canonical"/u.test(tag))
  const alternates = links.filter((tag) => /\brel="alternate"/u.test(tag) && /\bhref[Ll]ang=/u.test(tag))
  const [href = ""] = canonical.map((tag) => CANONICAL_HREF.exec(tag)?.groups?.["url"])

  return [
    { passes: new RegExp(String.raw`<html\b[^>]*\blang="${locale}"`, "u").test(html), problem: "Incorrect document language" },
    {
      passes: canonical.length === CANONICAL_LINKS && alternates.length === ALTERNATE_LINKS,
      problem: "Missing or duplicate localized SEO links",
    },
    { passes: URL.parse(href)?.pathname === localized, problem: "Incorrect canonical URL" },
  ]
    .filter(({ passes }) => !passes)
    .map(({ problem }) => `${problem}: ${localized}`)
}

const verifyLocalizedPages = ({ client }: Build): void => {
  accessSync(join(client, "index.html"))

  const problems = I18N.SUPPORTED_LOCALES.flatMap((locale) =>
    LOCALIZED_PAGES.map((pathname) => ({ locale, localized: localizePathname({ locale, pathname }) })),
  ).flatMap(({ locale, localized }) =>
    localizedPageProblems({ html: readFileSync(join(client, localized, "index.html"), "utf8"), locale, localized }),
  )
  refuseAny({ found: problems, message: () => problems.join("\n") })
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

    refuseAny({
      found: prerendered,
      message: (pages) => `Unexpected prerendered page under ${route}, which the Worker renders on each request: ${pages}`,
    })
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

  refuseAny({
    found: heavyPages.map(({ bytes, page }) => `${page} (${bytes} bytes)`),

    message: (pages) =>
      `Prerendered pages with more HTML than PAGE_HTML_MAX_KILOBYTES: ${pages}; style a repeated element from its container or paginate the list that grows`,
  })

  const [heaviestPage] = pageSizes

  return heaviestPage
}

const verifyEntryHints = ({ client }: Build): void => {
  const pagesWithDependencyHints = listPrerenderedPages(client).filter((page) => {
    const html = readFileSync(join(client, page), "utf8")
    const entry = CLIENT_ENTRY_SCRIPT.exec(html)?.groups?.["entry"]
    const hints = [...html.matchAll(MODULE_PRELOAD_HINT)].map(([tag]) => tag)

    return hints.length !== 1 || !hints.every((hint) => hint.includes(` href="/${entry}"`) && ENTRY_HINT_PRIORITY.test(hint))
  })

  refuseAny({
    found: pagesWithDependencyHints,
    message: (pages) => `Prerendered pages must carry one modulepreload hint, for their entry script at low priority: ${pages}`,
  })
}

const clientEntryOf = ({ client, root }: Build): string => {
  const index = join(client, "index.html")
  const clientEntry = CLIENT_ENTRY_SCRIPT.exec(readFileSync(index, "utf8"))?.groups?.["entry"] ?? ""

  if (clientEntry !== "") {
    return resolve(client, clientEntry)
  }

  throw new Error(`${relative(root, index)} loads no module script`)
}

const holdersOf = ({ files, pattern }: { files: readonly string[]; pattern: RegExp }): string[] =>
  files.filter((file) => pattern.test(readFileSync(file, "utf8")))

interface ClientAssets {
  readonly build: Build
  readonly clientAssets: readonly string[]
  readonly entry: string
  readonly staticallyImported: ReadonlySet<string>
}

const verifyCheckoutEmbed = ({ build: { root, scans }, clientAssets, entry, staticallyImported }: ClientAssets): void => {
  const checkoutEmbeds = holdersOf({ files: clientAssets, pattern: CHECKOUT_EMBED })
  const [checkoutEmbed = ""] = checkoutEmbeds
  const lazilyImported = new Set(clientAssets.flatMap((file) => relativeImportsOf({ file, kind: IMPORT_KIND.DYNAMIC, scans })))

  if (checkoutEmbeds.length !== 1) {
    throw new Error(`Expected Polar's checkout embed in one client asset, found it in ${checkoutEmbeds.length}`)
  }

  if (checkoutEmbed === entry || staticallyImported.has(checkoutEmbed)) {
    throw new Error(
      `Pages load Polar's checkout embed in ${relative(root, checkoutEmbed)} as their entry script or with a static import; import() it when a buyer starts a checkout`,
    )
  }

  if (lazilyImported.has(checkoutEmbed)) {
    return
  }

  throw new Error(`No client asset imports Polar's checkout embed in ${relative(root, checkoutEmbed)} when a checkout starts`)
}

interface LazyTables extends Pick<ClientAssets, "clientAssets"> {
  readonly eagerFiles: ReadonlySet<string>
  readonly lazyTable: (typeof LAZY_REPOSITORY_TABLES)[number]
  readonly root: string
}

const verifyLazyTables = ({ clientAssets, eagerFiles, lazyTable: { marker, module }, root }: LazyTables): void => {
  const holders = holdersOf({ files: clientAssets, pattern: marker })
  const shared = holders.filter((file) => eagerFiles.has(file)).map((file) => relative(root, file))

  if (holders.length === 0) {
    throw new Error(`No client asset holds the tables of ${module}`)
  }

  refuseAny({
    found: shared,
    message: (files) => `Every docs page loads the tables of ${module} in ${files}; import() them where a table prints them`,
  })
}

const verifyRepositoryTables = ({ build: { root, scans }, clientAssets, entry, staticallyImported }: ClientAssets): void => {
  const repositoryTables = new Set(holdersOf({ files: clientAssets, pattern: REPOSITORY_TABLES }))

  if (repositoryTables.size === 0) {
    throw new Error("No client asset holds the repository tables of .source/repository-facts/tables.ts")
  }

  const eagerTables = staticClosureOf({ entry, scans })
    .filter((file) => repositoryTables.has(file))
    .map((file) => relative(root, file))

  refuseAny({
    found: eagerTables,

    message: (files) =>
      `Every page loads the repository tables in ${files}; import .source/repository-facts/tables.ts only where a table is printed`,
  })

  for (const lazyTable of LAZY_REPOSITORY_TABLES) {
    verifyLazyTables({ clientAssets, eagerFiles: repositoryTables.union(staticallyImported), lazyTable, root })
  }
}

const verifyClientAssets = (build: Build): void => {
  const { assets, root, scans } = build
  const clientAssets = readdirSync(assets)
    .filter((name) => name.endsWith(".js"))
    .map((name) => resolve(assets, name))
  const serverOnly = clientAssets.filter((file) => importsOf({ file, scans }).some(({ path }) => path === SERVER_ONLY_MODULE))

  refuseAny({
    found: serverOnly.map((file) => relative(assets, file)),
    message: (files) => `Server-only code in client asset: ${files}`,
  })

  const entry = clientEntryOf(build)
  const eagerFiles = staticClosureOf({ entry, scans })
  const eagerMessages = holdersOf({ files: eagerFiles, pattern: PAGE_MESSAGES_LOADER }).map((file) => relative(root, file))

  refuseAny({
    found: eagerMessages,
    message: (files) => `Every page loads the message loaders of the page namespaces in ${files}; import them where a namespace is loaded`,
  })

  const staticallyImported = new Set(clientAssets.flatMap((file) => staticImportsOf({ file, scans })))

  verifyCheckoutEmbed({ build, clientAssets, entry, staticallyImported })
  verifyRepositoryTables({ build, clientAssets, entry, staticallyImported })

  const eagerPostEditors = holdersOf({ files: eagerFiles, pattern: POST_EDITOR }).map((file) => relative(root, file))

  refuseAny({
    found: eagerPostEditors,
    message: (files) => `Every page loads the blog post editor in ${files}; load it only on the admin's editor route`,
  })
}

const chunkOf = ({
  module,
  root,
  server,
  serverChunks,
}: Pick<Build, "root" | "server"> & { module: string; serverChunks: readonly string[] }): string => {
  for (const chunk of serverChunks) {
    if (readFileSync(chunk, "utf8").split("\n").includes(module)) {
      return chunk
    }
  }

  throw new Error(`No file in ${relative(root, server)} holds ${module.slice("// ".length)}`)
}

const applicationEntryOf = ({
  build,
  mainModule,
  serverChunks,
}: {
  build: Build
  mainModule: string
  serverChunks: readonly string[]
}): string => {
  if (build.environment === ENVIRONMENT.TEST) {
    return chunkOf({ ...build, module: WORKER_ENTRY_MODULE, serverChunks })
  }

  return resolve(build.server, mainModule)
}

const heavyPackagesOf = (files: readonly string[]) =>
  new Set(files.flatMap((file) => Array.from(readFileSync(file, "utf8").matchAll(HEAVY_PACKAGE_MODULE), ({ groups }) => groups?.["name"])))

const verifyBootClosure = ({ entry, scans, serverChunks }: { entry: string; scans: Scans; serverChunks: readonly string[] }): number => {
  if (heavyPackagesOf(serverChunks).size === 0) {
    throw new Error("The Worker holds no module of drizzle-orm or resend, so this check no longer recognises one")
  }

  const bootClosure = staticClosureOf({ entry, scans })
  const bootBytes = bytesOf(bootClosure)
  const bootPackages = heavyPackagesOf(bootClosure)

  refuseAny({
    found: bootPackages,
    message: (packages) => `The Worker loads ${packages} on every cold start; import it where a request needs it`,
  })

  if (bootBytes > BOOT_CLOSURE_MAX_BYTES) {
    throw new Error(`The Worker loads ${bootBytes} bytes on every cold start, more than BOOT_CLOSURE_MAX_BYTES`)
  }

  return bootBytes
}

const verifyWorkerModules = ({
  environment,
  root,
  serverChunks,
}: Pick<Build, "environment" | "root"> & { serverChunks: readonly string[] }): number => {
  const contentChunks = holdersOf({ files: serverChunks, pattern: CONTENT_MODULE })

  refuseAny({
    found: contentChunks.map((file) => relative(root, file)),

    message: (files) =>
      `The deployed Worker holds docs, changelog or blog content or the docs page records in ${files}; it serves those pages prerendered and reads only the docs navigation and the blog indexes`,
  })

  const testChunks = holdersOf({ files: serverChunks, pattern: TEST_WORKER_MODULE })

  if (environment === ENVIRONMENT.TEST && testChunks.length === 0) {
    throw new Error("The test Worker holds no module from e2e/ or src/lib/testing/, so this check no longer recognises one")
  }

  refuseAny({
    found: environment === ENVIRONMENT.TEST ? [] : testChunks.map((file) => relative(root, file)),

    message: (files) =>
      `The ${environment} Worker holds test doubles or /__test/ endpoints in ${files}; only the test Worker may import e2e/ or src/lib/testing/`,
  })

  return testChunks.length
}

const verifyWorkerSize = (serverChunks: readonly string[]): number => {
  const serverBytes = bytesOf(serverChunks)

  if (serverChunks.length > WORKER_MAX_FILES || serverBytes > WORKER_MAX_MEBIBYTES * BYTES_PER_MEBIBYTE) {
    throw new Error(
      `The deployed Worker has ${serverChunks.length} files and ${serverBytes} bytes, more than WORKER_MAX_FILES or WORKER_MAX_MEBIBYTES; a new isolate holds the source of every module of the Worker`,
    )
  }

  return serverBytes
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
  const mainModule = await verifyBuildOutput(build)

  const { budgetedPages, heaviestPage } = verifyPrerenderedPages(build)

  verifyClientAssets(build)

  const serverChunks = globSync("**/*.js", { cwd: build.server }).map((file) => resolve(build.server, file))
  const bootBytes = verifyBootClosure({
    entry: applicationEntryOf({ build, mainModule, serverChunks }),
    scans: build.scans,
    serverChunks,
  })
  const testChunks = verifyWorkerModules({ ...build, serverChunks })

  const serverBytes = verifyWorkerSize(serverChunks)
  const routeTree = chunkOf({ ...build, module: ROUTE_TREE_MODULE, serverChunks })
  const routeTreeBytes = bytesOf(staticClosureOf({ entry: routeTree, scans: build.scans }))

  await Promise.all([verifyContent(build), verifyWorkerPages({ environment, mainModule, root })])

  process.stdout.write(
    `Verified the ${environment} Worker deployment config, prerendered locales and content pages, one entry script hint per prerendered page, fonts, client assets, an entry script without the page messages or the repository tables, Polar's checkout embed loaded only when a checkout starts, the ${bootBytes} bytes the Worker loads on a cold start, the ${routeTreeBytes} bytes of the route tree, a heaviest prerendered page of ${heaviestPage?.bytes} bytes in ${heaviestPage?.page}, ${budgetedPages.pages} prerendered pages within the budgets of their kind (${describeBudgets(budgetedPages)}), a Worker of ${serverChunks.length} files and ${serverBytes} bytes without any docs or blog content or docs page records, ${testChunks} of them with test doubles or /__test/ endpoints, and one docs search index per locale with every docs page of that locale.\n`,
  )
}

await runProgramAsync({ main: verifyBuild, meta: import.meta })
