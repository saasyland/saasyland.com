import { existsSync, globSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { type Plugin, createBuilder, createServer } from "vite-plus"
import { describe, expect, it, onTestFinished } from "vite-plus/test"
import { exactRegex, prefixRegex } from "vite/rolldown/pluginutils"

import { deployedWorker } from "~/src/lib/build/deployed-worker.vite"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

const CHANGELOG_PAGE = "virtual:changelog-pages/en-US/2.mdx"
const DOCS_PAGES = "virtual:content-indexes/docs-pages-pl-PL"
const LANDING_MESSAGES = "messages/en-US/pages.landing.json"
const LEGAL_MESSAGES = "messages/de-DE/pages.legal.terms.json"
const ACCOUNT_MESSAGES = "messages/en-US/pages.account.json"
const CLIENT_OUT_DIR = "dist/client"
const SERVER_OUT_DIR = "dist/server"
const LOGO = "logo.svg"
const BADGE = "badge.svg"
const STALE_FILE = `${SERVER_OUT_DIR}/stale.js`
const PRERENDERED_INDEX = "index.html"
const CLIENT_SCRIPT = "index.js"
const PRERENDERED_ONLY = "served prerendered"
const STAND_IN_ERROR = "never compiles them"
const REFUSAL = "The deployed Worker is built from the ssr environment, after the client has its prerendered pages"

const CONTENT_MODULE = prefixRegex("\0content:")

const COMPILED_PAGES = ["/content/docs/getting-started/installation.en-US.mdx", "/content/blog/a-post.de-DE.mdx", CHANGELOG_PAGE]

const contentPlugin = (): Plugin => ({
  load: { filter: { id: CONTENT_MODULE }, handler: () => `export default ${JSON.stringify(PRERENDERED_ONLY)}` },
  name: "content",
  resolveId: {
    filter: { id: [...COMPILED_PAGES, DOCS_PAGES].map((source) => exactRegex(source)) },
    handler: (source) => `\0content:${source}`,
  },
})

const devServer = async () => {
  const server = await createServer({
    configFile: false,
    logLevel: "silent",
    plugins: [deployedWorker()],
    root: createContentDirectory({}),
    server: { middlewareMode: true, ws: false },
  })
  onTestFinished(() => server.close())

  return server.environments.ssr.pluginContainer
}

const project = (files: Readonly<Record<string, string>>): string =>
  createContentDirectory({
    [BADGE]: '<svg xmlns="http://www.w3.org/2000/svg" width="1"/>',
    [LOGO]: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    [STALE_FILE]: "stale",
    "server.js": `import logo from "./${LOGO}?url"\nimport badge from "./${BADGE}?url"\nexport default { fetch: () => new Response(logo + badge) }\n`,
    ...files,
  })

const builderOf = ({ clientInput, root }: { readonly clientInput: string; readonly root: string }) =>
  createBuilder({
    build: { assetsInlineLimit: 0 },
    builder: {
      buildApp: async (builder) => {
        for (const environment of Object.values(builder.environments)) {
          await builder.build(environment)
        }
      },

      sharedPlugins: true,
    },
    configFile: false,
    environments: {
      client: { build: { outDir: CLIENT_OUT_DIR, rolldownOptions: { input: join(root, clientInput) } } },
      ssr: { build: { emitAssets: true, outDir: SERVER_OUT_DIR, rolldownOptions: { input: join(root, "server.js") } } },
    },
    logLevel: "silent",
    plugins: [deployedWorker(), contentPlugin()],
    root,
  })

const workerCode = (root: string): string =>
  globSync(`${SERVER_OUT_DIR}/**/*.{js,mjs}`, { cwd: root })
    .map((file) => readFileSync(join(root, file), "utf8"))
    .join("\n")

const deployedWorkerImporting = async ({
  files = {},
  source,
}: {
  readonly files?: Readonly<Record<string, string>>
  readonly source: string
}): Promise<string> => {
  const root = project({
    [PRERENDERED_INDEX]: "<p></p>",
    "server.js": `import * as content from ${JSON.stringify(source)}\nexport default { fetch: () => Response.json(content) }\n`,
    ...files,
  })
  const builder = await builderOf({ clientInput: PRERENDERED_INDEX, root })

  await builder.buildApp()

  return workerCode(root)
}

describe("the deployed Worker's module stand-ins", () => {
  it.each(COMPILED_PAGES)(
    "stand in for %s with a module that throws, because the deployed Worker serves it prerendered",
    async (source) => {
      const code = await deployedWorkerImporting({ source })

      expect(code).toContain(STAND_IN_ERROR)
      expect(code).not.toContain(PRERENDERED_ONLY)
    },
  )

  it("stand in for the docs page records with an empty module", async () => {
    const code = await deployedWorkerImporting({ source: DOCS_PAGES })

    expect(code).toContain("Response.json")
    expect(code).not.toContain(STAND_IN_ERROR)
    expect(code).not.toContain(PRERENDERED_ONLY)
  })

  it("leave every other build to the plugins that resolve those modules", async () => {
    const container = await devServer()

    await expect(container.resolveId(CHANGELOG_PAGE)).resolves.toBeNull()
    await expect(container.resolveId(DOCS_PAGES)).resolves.toBeNull()
  })
})

describe("the messages only prerendered pages use", () => {
  const messages = JSON.stringify({ headline: PRERENDERED_ONLY })

  it.each([LANDING_MESSAGES, LEGAL_MESSAGES])("are left out of the deployed Worker: %s", async (file) => {
    const code = await deployedWorkerImporting({ files: { [file]: messages }, source: `./${file}` })

    expect(code).toContain("Response.json")
    expect(code).not.toContain(PRERENDERED_ONLY)
  })

  it("stay in every other build, and other messages stay in the deployed Worker", async () => {
    const container = await devServer()

    const landing = await container.transform(messages, `/project/${LANDING_MESSAGES}`)
    const code = await deployedWorkerImporting({ files: { [ACCOUNT_MESSAGES]: messages }, source: `./${ACCOUNT_MESSAGES}` })

    expect(landing.code).toContain(PRERENDERED_ONLY)
    expect(code).toContain(PRERENDERED_ONLY)
  })
})

describe("the deployed Worker's build", () => {
  it("builds the Worker again after prerendering, from an empty folder and without the assets, which the client serves", async () => {
    const root = project({ [PRERENDERED_INDEX]: `<img src="./${LOGO}">` })
    const builder = await builderOf({ clientInput: PRERENDERED_INDEX, root })

    await builder.buildApp()

    const clientLogos = globSync(`${CLIENT_OUT_DIR}/**/logo-*.svg`, { cwd: root })
    const [clientLogo = ""] = clientLogos

    expect(clientLogos).toHaveLength(1)
    expect(existsSync(join(root, STALE_FILE))).toBe(false)
    expect(globSync(`${SERVER_OUT_DIR}/**/*.svg`, { cwd: root })).toStrictEqual([])
    expect(workerCode(root)).toContain(clientLogo.slice(CLIENT_OUT_DIR.length))
  })

  it("refuses to build before the pages are prerendered", async () => {
    const root = project({ [CLIENT_SCRIPT]: "export {}" })
    const builder = await builderOf({ clientInput: CLIENT_SCRIPT, root })

    await expect(builder.buildApp()).rejects.toThrow(REFUSAL)
  })

  it("refuses to build without the client and ssr environments", async () => {
    const root = project({ [PRERENDERED_INDEX]: "<p></p>" })
    const builder = await builderOf({ clientInput: PRERENDERED_INDEX, root })
    delete builder.environments["ssr"]

    await expect(builder.buildApp()).rejects.toThrow(REFUSAL)
  })
})
