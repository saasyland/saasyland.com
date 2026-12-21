import { existsSync, globSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { createBuilder, createServer } from "vite-plus"
import { afterEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test"

import { deployedWorker } from "~/src/platform/deployed-worker.vite"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

const DEPLOYED_WORKER_BUILD = "DEPLOYED_WORKER_BUILD"
const PRERENDERED_PAGE = "\0saasyland:prerendered-page"
const PRERENDERED_DOCS_PAGES = "\0saasyland:prerendered-docs-pages"
const COMPILED_DOCS_PAGE = "/project/content/docs/getting-started/installation.en-US.mdx"
const COMPILED_BLOG_POST = "/project/content/blog/a-post.de-DE.mdx"
const CHANGELOG_PAGE = "virtual:changelog-pages/en-US/2.mdx"
const DOCS_PAGES = "virtual:content-indexes/docs-pages-pl-PL"
const LANDING_MESSAGES = "/project/messages/en-US/pages.landing.json"
const LEGAL_MESSAGES = "/project/messages/de-DE/pages.legal.terms.json"
const ACCOUNT_MESSAGES = "/project/messages/en-US/pages.account.json"
const MESSAGE_KEY = "headline"
const CLIENT_OUT_DIR = "dist/client"
const SERVER_OUT_DIR = "dist/server"
const LOGO = "logo.svg"
const BADGE = "badge.svg"
const STALE_FILE = `${SERVER_OUT_DIR}/stale.js`
const PRERENDERED_INDEX = "index.html"
const CLIENT_SCRIPT = "index.js"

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
    },
    configFile: false,
    environments: {
      client: { build: { outDir: CLIENT_OUT_DIR, rolldownOptions: { input: join(root, clientInput) } } },
      ssr: { build: { emitAssets: true, outDir: SERVER_OUT_DIR, rolldownOptions: { input: join(root, "server.js") } } },
    },
    logLevel: "silent",
    plugins: [deployedWorker()],
    root,
  })

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("the deployed Worker's module stand-ins", () => {
  it.each([COMPILED_DOCS_PAGE, COMPILED_BLOG_POST, CHANGELOG_PAGE])(
    "stand in for %s with a module that throws, because the deployed Worker serves it prerendered",
    async (source) => {
      vi.stubEnv(DEPLOYED_WORKER_BUILD, "true")
      const container = await devServer()

      await expect(container.resolveId(source)).resolves.toMatchObject({ id: PRERENDERED_PAGE })
      await expect(container.load(PRERENDERED_PAGE)).resolves.toContain("throw new Error")
    },
  )

  it("stand in for the docs page records with an empty module", async () => {
    vi.stubEnv(DEPLOYED_WORKER_BUILD, "true")
    const container = await devServer()

    await expect(container.resolveId(DOCS_PAGES)).resolves.toMatchObject({ id: PRERENDERED_DOCS_PAGES })
    await expect(container.load(PRERENDERED_DOCS_PAGES)).resolves.toBe("export default {}")
  })

  it("leave every other build to the plugins that resolve those modules", async () => {
    vi.stubEnv(DEPLOYED_WORKER_BUILD, "false")
    const container = await devServer()

    await expect(container.resolveId(CHANGELOG_PAGE)).resolves.toBeNull()
    await expect(container.resolveId(DOCS_PAGES)).resolves.toBeNull()
  })
})

describe("the messages only prerendered pages use", () => {
  it.each([LANDING_MESSAGES, LEGAL_MESSAGES])("are left out of the deployed Worker: %s", async (id) => {
    vi.stubEnv(DEPLOYED_WORKER_BUILD, "true")
    const container = await devServer()

    const { code } = await container.transform(JSON.stringify({ [MESSAGE_KEY]: "x" }), id)

    expect(code).not.toContain(MESSAGE_KEY)
  })

  it("stay in every other build, and other messages stay in the deployed Worker", async () => {
    vi.stubEnv(DEPLOYED_WORKER_BUILD, "false")
    const container = await devServer()
    const messages = JSON.stringify({ [MESSAGE_KEY]: "x" })

    const landing = await container.transform(messages, LANDING_MESSAGES)

    vi.stubEnv(DEPLOYED_WORKER_BUILD, "true")
    const account = await container.transform(messages, ACCOUNT_MESSAGES)

    expect(landing.code).toContain(MESSAGE_KEY)
    expect(account.code).toContain(MESSAGE_KEY)
  })
})

describe("the deployed Worker's build", () => {
  it("builds the Worker again after prerendering, from an empty folder, keeping only the assets the client does not serve", async () => {
    vi.stubEnv(DEPLOYED_WORKER_BUILD, "false")
    const root = project({ [PRERENDERED_INDEX]: `<img src="./${LOGO}">` })
    const builder = await builderOf({ clientInput: PRERENDERED_INDEX, root })

    await builder.buildApp()

    const clientLogos = globSync(`${CLIENT_OUT_DIR}/**/logo-*.svg`, { cwd: root })
    const [clientLogo = ""] = clientLogos
    const [worker = ""] = globSync(`${SERVER_OUT_DIR}/*.{js,mjs}`, { cwd: root })

    expect(clientLogos).toHaveLength(1)
    expect(existsSync(join(root, STALE_FILE))).toBe(false)
    expect(globSync(`${SERVER_OUT_DIR}/**/logo-*.svg`, { cwd: root })).toStrictEqual([])
    expect(globSync(`${SERVER_OUT_DIR}/**/badge-*.svg`, { cwd: root })).toHaveLength(1)
    expect(readFileSync(join(root, worker), "utf8")).toContain(clientLogo.slice(CLIENT_OUT_DIR.length))
    expect(process.env[DEPLOYED_WORKER_BUILD]).toBe("true")
  })

  it("refuses to build before the pages are prerendered", async () => {
    vi.stubEnv(DEPLOYED_WORKER_BUILD, "false")
    const root = project({ [CLIENT_SCRIPT]: "export {}" })
    const builder = await builderOf({ clientInput: CLIENT_SCRIPT, root })

    await expect(builder.buildApp()).rejects.toThrow("The deployed Worker must be built after prerendering")
  })

  it("refuses to build without the client and ssr environments", async () => {
    vi.stubEnv(DEPLOYED_WORKER_BUILD, "false")
    const root = project({ [PRERENDERED_INDEX]: "<p></p>" })
    const builder = await builderOf({ clientInput: PRERENDERED_INDEX, root })
    delete builder.environments["ssr"]

    await expect(builder.buildApp()).rejects.toThrow("The deployed Worker needs the client and ssr environments")
  })
})
