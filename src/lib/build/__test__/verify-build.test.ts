import { getRootConfigPath, getWorkerConfigPath } from "@cloudflare/build-output-utils"
import { createSearchAPI } from "fumadocs-core/search/server"
import { execFileSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import process from "node:process"
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { readWorker } from "~/src/integrations/cloudflare-workers/workers.config"
import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"
import { readMigrations } from "~/src/integrations/drizzle-orm/drizzle.migrations"
import { changelogPagePath } from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BUILD } from "~/src/modules/_core/constants/build"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { PERFORMANCE } from "~/src/modules/_core/constants/performance"
import { PRELOAD } from "~/src/modules/_core/constants/preload"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import type { Environment } from "~/src/modules/_core/types/environment"
import type { Performance } from "~/src/modules/_core/types/performance"

import { describeBudgets, verifyPageBudgets } from "~/src/lib/build/page-budgets"
import { scanImports, verifyBuild } from "~/src/lib/build/verify-build"
import { totalOf } from "~/src/lib/collections/total"
import { systemExecutable } from "~/src/lib/programs/executables"
import { changelogDays, changelogFiles } from "~/src/lib/testing/lib/changelog-days"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { localeLinkTags } from "~/src/lib/testing/lib/locale-link-tags"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

interface SearchPage {
  readonly title: string
  readonly url: string
}

const PROJECT = process.cwd()
const ROOT_CONFIG = relative(PROJECT, getRootConfigPath(PROJECT))
const WORKER_CONFIG = relative(PROJECT, getWorkerConfigPath(PROJECT))
const ASSETS_DIR = join(BUILD.CLIENT_DIRECTORY, STATIC_FILES.DIRECTORY.BUILD)
const ENTRY = `/${STATIC_FILES.DIRECTORY.BUILD}/entry.js`
const ENTRY_HINT = `<link rel="${PRELOAD.MODULE_PRELOAD}" href="${ENTRY}" fetchpriority="${PRELOAD.ENTRY_PRIORITY}">`
const ENTRY_SCRIPT = `<script type="module" src="${ENTRY}"></script>`
const HASH = "0a1b2c"
const SECOND_CHANGELOG_PAGE = FUMADOCS.CHANGELOG.FIRST_PAGE + 1
const GIT_SETTINGS = [
  "-c",
  "user.name=SaaSy Land",
  "-c",
  "user.email=tests@saasyland.com",
  "-c",
  "commit.gpgsign=false",
  "-c",
  "core.hooksPath=/dev/null",
]
const DOCS_TITLE = "Documentation"
const DOCS_PAGES: readonly SearchPage[] = [{ title: DOCS_TITLE, url: ROUTES.DOCS.INDEX }]
const PUBLISHED_POST = "launch"
const DRAFT_POST = "draft"
const SECOND_LOCALE: I18n["locale"] = I18N.SUPPORTED_LOCALE.DE_DE
const LOCALIZED_HOME = localizePathname({ locale: SECOND_LOCALE, pathname: ROUTES.HOME })
const DEFAULT_HOME = localizePathname({ locale: I18N.DEFAULT_LOCALE, pathname: ROUTES.HOME })
const LOCALE_ALIAS = `/${I18N.DEFAULT_LOCALE}`
const OTHER_WORKER = "saasyland-other"
const CHECKOUT_EMBED = 'export const spinner = "polar-loader-spinner"\n'
const GLOSSARY = "export default JSON.parse('{\"germanTerms\":[]}')\n"
const EMPTY_MODULE = "export {}\n"
const DOCS_BODY = `<main>${"Documentation. ".repeat(100)}</main>`

const clientFile = (path: string): string => join(BUILD.CLIENT_DIRECTORY, path)
const assetFile = (name: string): string => join(ASSETS_DIR, name)
const serverFile = (name: string): string => join(BUILD.SERVER_DIRECTORY, name)
const pageFile = (pathname: string): string => clientFile(join(pathname, "index.html"))
const docsPagesFile = (locale: string): string => assetFile(`docs-pages-${locale}-${HASH}.js`)
const searchIndexFile = (locale: string): string => assetFile(`search-index-${locale}-${HASH}.json`)

const document = ({
  body = "",
  head = `${ENTRY_HINT}${ENTRY_SCRIPT}`,
  locale = I18N.DEFAULT_LOCALE,
}: { body?: string; head?: string; locale?: string } = {}): string =>
  `<!doctype html><html lang="${locale}"><head>${head}</head><body>${body}</body></html>`

const localizedPage = ({ locale, pathname }: { locale: string; pathname: string }): string =>
  document({ head: `${localeLinkTags(pathname)}${ENTRY_HINT}${ENTRY_SCRIPT}`, locale })

const mdx = (frontmatter: string): string => `---\n${frontmatter}\n---\n\nBody\n`

const searchIndex = async (pages: readonly SearchPage[]): Promise<string> =>
  JSON.stringify(
    await createSearchAPI("advanced", {
      indexes: pages.map(({ title, url }) => ({
        breadcrumbs: [],
        description: "",
        id: url,
        structuredData: { contents: [], headings: [] },
        title,
        url,
      })),
    }).export(),
  )

const LOCALIZED_FILES = I18N.SUPPORTED_LOCALES.flatMap((locale) =>
  BUILD.LOCALIZED_PAGES.map((pathname) => {
    const localized = localizePathname({ locale, pathname })

    return [pageFile(localized), localizedPage({ locale, pathname: localized })] as const
  }),
)

const DOCS_FILES = await Promise.all(
  I18N.SUPPORTED_LOCALES.map(async (locale) => {
    const pages = DOCS_PAGES.filter(() => locale === I18N.DEFAULT_LOCALE)
    const records = Object.fromEntries(pages.map(({ url }) => [url, { pathname: url }]))

    return {
      [docsPagesFile(locale)]: `export default ${JSON.stringify(records)}\n`,
      [searchIndexFile(locale)]: await searchIndex(pages),
    }
  }),
)

const SERVER_ENTRY = 'export { default } from "./server.js"\n'
const SERVER_MODULE =
  '// src/server.ts\nexport default { fetch: ({ url }) => new Response("", { status: url.includes("/unknown-") ? 404 : 200 }) }\n'
const ROUTE_TREE = "// src/routeTree.gen.ts\nexport const routeTree = {}\n"
const DATABASE = "// node_modules/.bun/drizzle-orm@0.45.4+e74b18373409d739/node_modules/drizzle-orm/index.js\nexport const db = {}\n"
const TEST_DOUBLES = "// e2e/test-doubles.ts\nexport const doubles = {}\n"
const MIGRATIONS = Object.fromEntries(readMigrations(DRIZZLE_PROJECT.out).map(({ name, sql }) => [join(DRIZZLE_PROJECT.out, name), sql]))
const TEST_WORKER = [SERVER_ENTRY, SERVER_MODULE, ROUTE_TREE, DATABASE, TEST_DOUBLES]
const PREVIEW_WORKER = [SERVER_ENTRY, SERVER_MODULE, ROUTE_TREE, DATABASE]
const CLIENT_ENTRY = [
  'import "./shared.js"',
  'export const checkout = () => import("./checkout.js")',
  'export const tables = () => import("./tables.js")',
  'export const glossary = () => import("./glossary.js")',
  'export const flows = () => import("./flows.js")',
  'export const editor = () => import("./editor.js")',
  "",
].join("\n")

const testWorkerFiles = (environment: Environment["name"]): Record<string, string> => {
  if (environment === ENVIRONMENT.NAME.TEST) {
    return { [serverFile("test-doubles.js")]: TEST_DOUBLES }
  }

  return {}
}

const workerConfig = (name: string): string =>
  JSON.stringify({ compatibilityDate: "2026-12-01", manifest: { mainModule: "index.js", modules: {}, type: "partial" }, name })

const buildFiles = ({ environment, mode }: { environment: Environment["name"]; mode: string }): Record<string, string> => ({
  [ROOT_CONFIG]: JSON.stringify({ buildContext: { isPreview: false, mode } }),
  [WORKER_CONFIG]: workerConfig(readWorker(environment).name),
  ...changelogFiles(),
  [join(FUMADOCS.DOCS.DIRECTORY, `index.${I18N.DEFAULT_LOCALE}.mdx`)]: mdx(`title: ${DOCS_TITLE}`),
  [join(FUMADOCS.BLOG.DIRECTORY, `${PUBLISHED_POST}.${I18N.DEFAULT_LOCALE}.mdx`)]: mdx("title: Launch"),
  [join(FUMADOCS.BLOG.DIRECTORY, `${DRAFT_POST}.${I18N.DEFAULT_LOCALE}.mdx`)]: mdx("title: Draft\npublished: false"),
  ...Object.fromEntries(LOCALIZED_FILES),
  [pageFile(ROUTES.DOCS.INDEX)]: document({ body: DOCS_BODY }),
  [pageFile(`${ROUTES.BLOG.INDEX}/${PUBLISHED_POST}`)]: document(),
  [pageFile(changelogPagePath(SECOND_CHANGELOG_PAGE))]: document(),
  [clientFile("fonts/inter.woff2")]: "font",
  [assetFile("entry.js")]: CLIENT_ENTRY,
  [assetFile("shared.js")]: 'export const shared = "shared"\n',
  [assetFile("checkout.js")]: CHECKOUT_EMBED,
  [assetFile("tables.js")]: "export const bundleBuckets = []\n",
  [assetFile("glossary.js")]: GLOSSARY,
  [assetFile("flows.js")]: "export default JSON.parse('{\"toBuild\":[]}')\n",
  [assetFile("editor.js")]: 'export const editor = "mdxeditor-root-contenteditable"\n',
  ...Object.fromEntries(DOCS_FILES.flatMap((files) => Object.entries(files))),
  [serverFile("index.js")]: SERVER_ENTRY,
  [serverFile("server.js")]: SERVER_MODULE,
  [serverFile("route-tree.js")]: ROUTE_TREE,
  [serverFile("database.js")]: DATABASE,
  ...MIGRATIONS,
  ...testWorkerFiles(environment),
})

interface BuildFixture {
  readonly environment?: Environment["name"]
  readonly files?: Readonly<Record<string, string>>
  readonly mode?: string
  readonly omit?: readonly string[]
}

const history = mkdtempSync(join(tmpdir(), "verify-build-history-"))

const git = ({ args, env = {} }: { args: readonly string[]; env?: Readonly<Record<string, string>> }): void => {
  execFileSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), [...GIT_SETTINGS, ...args], {
    cwd: history,
    env: { ...process.env, ...env },
  })
}

const createBuild = ({ environment = ENVIRONMENT.NAME.TEST, files = {}, mode = environment, omit = [] }: BuildFixture = {}): string => {
  const sources = Object.entries({ ...buildFiles({ environment, mode }), ...files }).filter(([path]) => !omit.includes(path))

  withScriptArguments([environment])

  return createContentDirectory({ ...Object.fromEntries(sources), ".git": `gitdir: ${join(history, ".git")}\n` })
}

const fetchFile = (input: RequestInfo | URL): Promise<Response> => {
  const url = new URL(input instanceof Request ? input.url : input)

  return Promise.resolve(new Response(readFileSync(url, "utf8")))
}

const bytes = (source: string): number => Buffer.byteLength(source)

const sizeOf = (sources: readonly string[]): number => totalOf({ rows: sources, value: (source) => bytes(source) })

const verifiedMessage = ({
  boot,
  budgets,
  environment,
  server,
  testChunks,
}: {
  boot: readonly string[]
  budgets: Performance["budgetReport"]
  environment: Environment["name"]
  server: readonly string[]
  testChunks: number
}): string =>
  `Verified the ${environment} Worker deployment config, prerendered locales and content pages, one entry script hint per prerendered page, fonts, client assets, an entry script without the page messages or the repository tables, Polar's checkout embed loaded only when a checkout starts, the ${sizeOf(boot)} bytes the Worker loads on a cold start, the ${bytes(ROUTE_TREE)} bytes of the route tree, a heaviest prerendered page of ${bytes(document({ body: DOCS_BODY }))} bytes in docs/index.html, ${budgets.pages} prerendered pages within the budgets of their kind (${describeBudgets(budgets)}), a Worker of ${server.length} files and ${sizeOf(server)} bytes without any docs or blog content or docs page records, ${testChunks} of them with test doubles or /__test/ endpoints, and one docs search index per locale with every docs page of that locale.\n`

const expectFailure = async ({ fixture, message }: { fixture: BuildFixture; message: string }): Promise<void> => {
  const root = createBuild(fixture)

  await expect(verifyBuild(root)).rejects.toThrow(message)
}

beforeAll(() => {
  git({ args: ["init", "--quiet", "--initial-branch=main"] })

  for (const { committedAt, key } of changelogDays()) {
    git({
      args: ["commit", "--quiet", "--allow-empty", `--message=fix: an entry (#${key})`],
      env: { GIT_AUTHOR_DATE: committedAt, GIT_COMMITTER_DATE: committedAt },
    })
  }
})

beforeEach(() => {
  vi.stubGlobal("fetch", fetchFile)
})

afterAll(() => {
  rmSync(history, { force: true, recursive: true })
})

describe(scanImports, () => {
  it("lists the import statements in source order and then the dynamic imports of a constant path, as Bun's Transpiler.scan does", () => {
    const code = [
      'import first from "./first.js"',
      'import "./side-effect.js"',
      'export { named } from "./named.js"',
      'export * from "./all.js"',
      'export * as namespace from "./namespace.js"',
      "const local = 1",
      "export { local }",
      'export const later = () => import("./lazy.js")',
      "export const template = () => import(`./template.js`)",
      "export const computed = (name) => import(name)",
      `export const interpolated = (name) => import(\`./\${name}.js\`)`,
      "export const numeric = () => import(1)",
      'export const required = () => require("./required.js")',
      'import "cloudflare:workers"',
      "console.log(first, import.meta.url)",
    ].join("\n")

    expect(scanImports({ code, file: "chunk.js" })).toStrictEqual([
      { kind: BUILD.IMPORT_KIND.STATIC, path: "./first.js" },
      { kind: BUILD.IMPORT_KIND.STATIC, path: "./side-effect.js" },
      { kind: BUILD.IMPORT_KIND.STATIC, path: "./named.js" },
      { kind: BUILD.IMPORT_KIND.STATIC, path: "./all.js" },
      { kind: BUILD.IMPORT_KIND.STATIC, path: "./namespace.js" },
      { kind: BUILD.IMPORT_KIND.STATIC, path: "cloudflare:workers" },
      { kind: BUILD.IMPORT_KIND.DYNAMIC, path: "./lazy.js" },
      { kind: BUILD.IMPORT_KIND.DYNAMIC, path: "./template.js" },
    ])
  })

  it("refuses a file that does not parse", () => {
    expect(() => scanImports({ code: "import {", file: "chunk.js" })).toThrow("chunk.js does not parse, so its imports cannot be scanned: ")
  })
})

describe("verifyBuild on a whole build", () => {
  it("verifies a test build and reports its sizes", async () => {
    const output = captureProgramOutput()

    const root = createBuild()

    await verifyBuild(root)

    const budgets = verifyPageBudgets(join(root, BUILD.CLIENT_DIRECTORY))

    expect(output.stdout()).toBe(
      verifiedMessage({
        boot: [SERVER_MODULE],
        budgets,
        environment: ENVIRONMENT.NAME.TEST,
        server: TEST_WORKER,
        testChunks: 1,
      }),
    )
  })

  it("verifies a preview build from the Worker's main module", async () => {
    const output = captureProgramOutput()

    const root = createBuild({ environment: ENVIRONMENT.NAME.PREVIEW })

    await verifyBuild(root)

    const budgets = verifyPageBudgets(join(root, BUILD.CLIENT_DIRECTORY))

    expect(output.stdout()).toBe(
      verifiedMessage({
        boot: [SERVER_ENTRY, SERVER_MODULE],
        budgets,
        environment: ENVIRONMENT.NAME.PREVIEW,
        server: PREVIEW_WORKER,
        testChunks: 0,
      }),
    )
  })
})

describe("verifyBuild on the Build Output and the prerendered pages", () => {
  it("refuses a Build Output made in another mode", async () => {
    await expectFailure({ fixture: { mode: ENVIRONMENT.NAME.PREVIEW }, message: "The Build Output records the preview mode, not test" })
  })

  it("refuses the build of another Worker", async () => {
    await expectFailure({
      fixture: { files: { [WORKER_CONFIG]: workerConfig(OTHER_WORKER) } },
      message: `The Worker build is ${OTHER_WORKER}, not the test Worker`,
    })
  })

  it("refuses a localized page in another language", async () => {
    await expectFailure({
      fixture: { files: { [pageFile(LOCALIZED_HOME)]: localizedPage({ locale: I18N.DEFAULT_LOCALE, pathname: LOCALIZED_HOME }) } },
      message: `Incorrect document language: ${LOCALIZED_HOME}`,
    })
  })

  it("refuses a localized page without its locale links", async () => {
    await expectFailure({
      fixture: { files: { [pageFile(LOCALIZED_HOME)]: document({ locale: SECOND_LOCALE }) } },
      message: `Missing or duplicate localized SEO links: ${LOCALIZED_HOME}`,
    })
  })

  it.each([
    { canonical: "a canonical link to another page", links: localeLinkTags(DEFAULT_HOME) },
    {
      canonical: "a canonical link without a URL",
      links: localeLinkTags(LOCALIZED_HOME).replace(`<link rel="canonical" href="${APP_URL}${LOCALIZED_HOME}">`, '<link rel="canonical">'),
    },
  ])("refuses a localized page with $canonical", async ({ links }) => {
    const head = `${links}${ENTRY_HINT}${ENTRY_SCRIPT}`

    await expectFailure({
      fixture: { files: { [pageFile(LOCALIZED_HOME)]: document({ head, locale: SECOND_LOCALE }) } },
      message: `Incorrect canonical URL: ${LOCALIZED_HOME}`,
    })
  })

  it("refuses a prerendered locale alias", async () => {
    await expectFailure({
      fixture: { files: { [pageFile(LOCALE_ALIAS)]: document() } },
      message: `Unexpected prerendered locale alias: ${LOCALE_ALIAS}`,
    })
  })

  it("refuses a prerendered page the Worker renders on each request", async () => {
    await expectFailure({
      fixture: { files: { [pageFile(ROUTES.ADMIN.INDEX)]: document() } },
      message: `Unexpected prerendered page under ${ROUTES.ADMIN.INDEX}, which the Worker renders on each request: index.html`,
    })
  })

  it("refuses a page with more HTML than PERFORMANCE.PAGE.HTML_MAX_KILOBYTES", async () => {
    const page = document({ body: "x".repeat(PERFORMANCE.PAGE.HTML_MAX_KILOBYTES * FILE_SIZE.BYTES_PER_KILOBYTE) })

    await expectFailure({
      fixture: { files: { [pageFile(ROUTES.DOCS.INDEX)]: page } },
      message: `Prerendered pages with more HTML than PERFORMANCE.PAGE.HTML_MAX_KILOBYTES: docs/index.html (${bytes(page)} bytes); style a repeated element from its container or paginate the list that grows`,
    })
  })

  it.each([
    { head: ENTRY_SCRIPT, hint: "no modulepreload hint" },
    {
      head: `<link rel="${PRELOAD.MODULE_PRELOAD}" href="/${STATIC_FILES.DIRECTORY.BUILD}/other.js" fetchpriority="${PRELOAD.ENTRY_PRIORITY}">${ENTRY_SCRIPT}`,
      hint: "a hint for another script",
    },
    { head: `<link rel="${PRELOAD.MODULE_PRELOAD}" href="${ENTRY}">${ENTRY_SCRIPT}`, hint: "an entry hint at the default priority" },
  ])("refuses a page with $hint", async ({ head }) => {
    await expectFailure({
      fixture: { files: { [pageFile(`${ROUTES.BLOG.INDEX}/${PUBLISHED_POST}`)]: document({ head }) } },
      message: "Prerendered pages must carry one modulepreload hint, for their entry script at low priority: blog/launch/index.html",
    })
  })

  it("refuses a published post that was not prerendered", async () => {
    await expectFailure({
      fixture: { files: { [join(FUMADOCS.BLOG.DIRECTORY, `missing.${I18N.DEFAULT_LOCALE}.mdx`)]: mdx("title: Missing") } },
      message: `Content page was not prerendered, and the deployed Worker cannot render it: ${ROUTES.BLOG.INDEX}/missing`,
    })
  })

  it("refuses a locale without its docs page records chunk", async () => {
    await expectFailure({
      fixture: { omit: [docsPagesFile(SECOND_LOCALE)] },
      message: `Expected one docs page records chunk for ${SECOND_LOCALE} in ${ASSETS_DIR}, found 0`,
    })
  })

  it("refuses a changelog page that was not prerendered", async () => {
    await expectFailure({
      fixture: { omit: [pageFile(changelogPagePath(SECOND_CHANGELOG_PAGE))] },
      message: `Docs pages were not prerendered, and the deployed Worker, which holds no docs page records, would answer them with 404: ${changelogPagePath(SECOND_CHANGELOG_PAGE)}`,
    })
  })
})

describe("verifyBuild on the client assets", () => {
  it("refuses a client asset that imports server-only code", async () => {
    await expectFailure({
      fixture: { files: { [assetFile("worker.js")]: 'import "cloudflare:workers"\n' } },
      message: "Server-only code in client asset: worker.js",
    })
  })

  it("refuses a home page without a module script", async () => {
    const head = `${localeLinkTags(ROUTES.HOME)}<link rel="${PRELOAD.MODULE_PRELOAD}" href="/undefined" fetchpriority="${PRELOAD.ENTRY_PRIORITY}">`

    await expectFailure({
      fixture: { files: { [pageFile(ROUTES.HOME)]: document({ head }) } },
      message: `${clientFile("index.html")} loads no module script`,
    })
  })

  it("refuses an entry script that loads the page message loaders", async () => {
    await expectFailure({
      fixture: { files: { [assetFile("shared.js")]: 'export const messages = "messages/en-US/pages.home.json"\n' } },
      message: `Every page loads the message loaders of the page namespaces in ${assetFile("shared.js")}; import them where a namespace is loaded`,
    })
  })

  it.each([
    { count: 0, files: { [assetFile("checkout.js")]: "export const checkout = {}\n" } },
    { count: 2, files: { [assetFile("checkout-copy.js")]: CHECKOUT_EMBED } },
  ])("refuses a build with Polar's checkout embed in $count client assets", async ({ count, files }) => {
    await expectFailure({
      fixture: { files },
      message: `Expected Polar's checkout embed in one client asset, found it in ${count}`,
    })
  })

  it.each([
    { asset: "entry.js", files: { [assetFile("entry.js")]: `${CLIENT_ENTRY}${CHECKOUT_EMBED}` } },
    { asset: "shared.js", files: { [assetFile("shared.js")]: CHECKOUT_EMBED } },
  ])("refuses Polar's checkout embed in $asset, which every page loads", async ({ asset, files }) => {
    await expectFailure({
      fixture: { files: { ...files, [assetFile("checkout.js")]: "export const checkout = {}\n" } },
      message: `Pages load Polar's checkout embed in ${assetFile(asset)} as their entry script or with a static import; import() it when a buyer starts a checkout`,
    })
  })

  it("refuses Polar's checkout embed that no client asset imports", async () => {
    await expectFailure({
      fixture: { files: { [assetFile("entry.js")]: CLIENT_ENTRY.replace('import("./checkout.js")', "({})") } },
      message: `No client asset imports Polar's checkout embed in ${assetFile("checkout.js")} when a checkout starts`,
    })
  })

  it("refuses a build without the repository tables", async () => {
    await expectFailure({
      fixture: { files: { [assetFile("tables.js")]: "export const tables = []\n" } },
      message: "No client asset holds the repository tables of .source/repository-facts/tables.ts",
    })
  })

  it("refuses an entry script that loads the repository tables", async () => {
    await expectFailure({
      fixture: { files: { [assetFile("shared.js")]: "export const bundleBuckets = []\n" } },
      message: `Every page loads the repository tables in ${assetFile("shared.js")}; import .source/repository-facts/tables.ts only where a table is printed`,
    })
  })

  it("refuses a build without the glossary tables", async () => {
    await expectFailure({
      fixture: { files: { [assetFile("glossary.js")]: "export default {}\n" } },
      message: "No client asset holds the tables of .source/repository-facts/glossary.ts",
    })
  })

  it.each([
    { files: { [assetFile("tables.js")]: `export const bundleBuckets = []\n${GLOSSARY}` }, holder: "tables.js" },
    { files: { [assetFile("flows.js")]: `import "./glossary.js"\nexport default JSON.parse('{"toBuild":[]}')\n` }, holder: "glossary.js" },
  ])("refuses the glossary tables in $holder, which other tables load", async ({ files, holder }) => {
    await expectFailure({
      fixture: { files },
      message: `Every docs page loads the tables of .source/repository-facts/glossary.ts in ${assetFile(holder)}; import() them where a table prints them`,
    })
  })

  it("refuses an entry script that loads the blog post editor", async () => {
    await expectFailure({
      fixture: { files: { [assetFile("shared.js")]: 'export const editor = "mdxeditor-root-contenteditable"\n' } },
      message: `Every page loads the blog post editor in ${assetFile("shared.js")}; load it only on the admin's editor route`,
    })
  })
})

describe("verifyBuild on the Worker and the search indexes", () => {
  it.each([
    { file: "server.js", source: "src/server.ts" },
    { file: "route-tree.js", source: "src/routeTree.gen.ts" },
  ])("refuses a Worker without $source", async ({ file, source }) => {
    await expectFailure({
      fixture: { files: { [serverFile(file)]: EMPTY_MODULE } },
      message: `No file in ${BUILD.SERVER_DIRECTORY} holds ${source}`,
    })
  })

  it("refuses a Worker that loads a heavy package on every cold start", async () => {
    await expectFailure({
      fixture: {
        files: {
          [serverFile("server.js")]: `${SERVER_MODULE}${DATABASE}// node_modules/.bun/resend@6.6.0/node_modules/resend/dist/index.mjs\n`,
        },
      },
      message: "The Worker loads drizzle-orm, resend on every cold start; import it where a request needs it",
    })
  })

  it("refuses a Worker in whose files it finds none of the heavy packages", async () => {
    await expectFailure({
      fixture: { omit: [serverFile("database.js")] },
      message: "The Worker holds no module of drizzle-orm or resend, so this check no longer recognises one",
    })
  })

  it("refuses a Worker that loads more than BOOT_CLOSURE_MAX_BYTES on every cold start", async () => {
    const server = `${SERVER_MODULE}export const padding = "${"x".repeat(PERFORMANCE.BOOT_CLOSURE_MAX_BYTES)}"\n`

    await expectFailure({
      fixture: { files: { [serverFile("server.js")]: server } },
      message: `The Worker loads ${bytes(server)} bytes on every cold start, more than BOOT_CLOSURE_MAX_BYTES`,
    })
  })

  it("refuses a Worker that holds docs content", async () => {
    await expectFailure({
      fixture: { files: { [serverFile("route-tree.js")]: `${ROUTE_TREE}// content/docs/index.en-US.mdx\n` } },
      message: `The deployed Worker holds docs, changelog or blog content or the docs page records in ${serverFile("route-tree.js")}; it serves those pages prerendered and reads only the docs navigation and the blog indexes`,
    })
  })

  it("refuses a test Worker without test doubles", async () => {
    await expectFailure({
      fixture: { omit: [serverFile("test-doubles.js")] },
      message: "The test Worker holds no module from e2e/ or src/lib/testing/, so this check no longer recognises one",
    })
  })

  it("refuses a preview Worker with test doubles", async () => {
    await expectFailure({
      fixture: { environment: ENVIRONMENT.NAME.PREVIEW, files: { [serverFile("test-doubles.js")]: TEST_DOUBLES } },
      message: `The preview Worker holds test doubles or /__test/ endpoints in ${serverFile("test-doubles.js")}; only the test Worker may import e2e/ or src/lib/testing/`,
    })
  })

  it("refuses a locale without its search index", async () => {
    await expectFailure({
      fixture: { omit: [searchIndexFile(SECOND_LOCALE)] },
      message: `Expected one search index for ${SECOND_LOCALE} in ${ASSETS_DIR}, found 0`,
    })
  })

  it("refuses a locale with two search indexes", async () => {
    await expectFailure({
      fixture: { files: { [assetFile(`search-index-${SECOND_LOCALE}-ffffff.json`)]: await searchIndex([]) } },
      message: `Expected one search index for ${SECOND_LOCALE} in ${ASSETS_DIR}, found 2`,
    })
  })

  it("refuses a search index without a docs page", async () => {
    await expectFailure({
      fixture: { files: { [searchIndexFile(I18N.DEFAULT_LOCALE)]: await searchIndex([]) } },
      message: `The ${I18N.DEFAULT_LOCALE} search index does not hold exactly the 1 pages of ${FUMADOCS.DOCS.DIRECTORY} under their ${I18N.DEFAULT_LOCALE} titles`,
    })
  })

  it("refuses a Worker with more than PERFORMANCE.WORKER.MAX_FILES files", async () => {
    const chunks = Array.from({ length: PERFORMANCE.WORKER.MAX_FILES }, (_, index): [string, string] => [
      serverFile(`chunk-${index}.js`),
      EMPTY_MODULE,
    ])

    await expectFailure({
      fixture: { files: Object.fromEntries(chunks) },
      message: `The deployed Worker has ${TEST_WORKER.length + PERFORMANCE.WORKER.MAX_FILES} files and ${sizeOf(TEST_WORKER) + PERFORMANCE.WORKER.MAX_FILES * bytes(EMPTY_MODULE)} bytes, more than PERFORMANCE.WORKER.MAX_FILES or PERFORMANCE.WORKER.MAX_MEBIBYTES; a new isolate holds the source of every module of the Worker`,
    })
  })

  it("refuses a Worker with more than PERFORMANCE.WORKER.MAX_MEBIBYTES", async () => {
    const chunk = `export const padding = "${"x".repeat(PERFORMANCE.WORKER.MAX_MEBIBYTES * FILE_SIZE.BYTES_PER_MEBIBYTE)}"\n`

    await expectFailure({
      fixture: { files: { [serverFile("padding.js")]: chunk } },
      message: `The deployed Worker has ${TEST_WORKER.length + 1} files and ${sizeOf([...TEST_WORKER, chunk])} bytes, more than PERFORMANCE.WORKER.MAX_FILES or PERFORMANCE.WORKER.MAX_MEBIBYTES; a new isolate holds the source of every module of the Worker`,
    })
  })
})

describe("verifyBuild on the pages the built Worker renders", () => {
  it("refuses a Worker that answers a page with a module the build replaced by one that throws", async () => {
    await expectFailure({
      fixture: {
        files: {
          [serverFile("prerendered-page.js")]: 'throw new Error("Served prerendered")\n',
          [serverFile("server.js")]:
            '// src/server.ts\nexport default { fetch: () => import("./prerendered-page.js").catch(() => new Response("", { status: 500 })) }\n',
        },
      },
      message: "The built Worker answers /admin with 500",
    })
  })

  it("refuses a Worker that sends the signed-in administrator from the admin console to the sign-in page", async () => {
    await expectFailure({
      fixture: {
        files: {
          [serverFile("server.js")]:
            '// src/server.ts\nexport default { fetch: () => new Response("", { headers: { Location: "/auth/sign-in" }, status: 307 }) }\n',
        },
      },
      message: "The built Worker answers /admin with 307",
    })
  })

  it("asks for the admin console and the workspace with the session of an administrator, and for the public pages without one", async () => {
    await expectFailure({
      fixture: {
        files: {
          [serverFile("server.js")]:
            '// src/server.ts\nexport default { fetch: ({ headers }) => new Response("", { status: headers.get("Cookie")?.includes("session_token=") ? 200 : 500 }) }\n',
        },
      },
      message: "The built Worker answers /api with 500",
    })
  })

  it("refuses a Worker that turns a visitor away from a public page", async () => {
    await expectFailure({
      fixture: {
        files: {
          [serverFile("server.js")]:
            '// src/server.ts\nexport default { fetch: ({ headers }) => new Response("", { status: headers.get("Cookie")?.includes("session_token=") ? 200 : 403 }) }\n',
        },
      },
      message: "The built Worker answers /api with 403, not 200",
    })
  })

  it("refuses a Worker that answers an unknown address with a page", async () => {
    await expectFailure({
      fixture: { files: { [serverFile("server.js")]: "// src/server.ts\nexport default { fetch: () => new Response() }\n" } },
      message: "The built Worker answers /unknown-page with 200, not 404",
    })
  })

  it("keeps the Worker it asks from reaching any other host", async () => {
    await expectFailure({
      fixture: {
        files: { [serverFile("server.js")]: '// src/server.ts\nexport default { fetch: () => fetch("https://example.com") }\n' },
      },
      message: "The built Worker answers /admin with 503",
    })
  })
})
