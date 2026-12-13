import { globSync, readFileSync, statSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { D1_HTTP_VARIABLES } from "~/src/integrations/drizzle-orm/drizzle.config"

import { DEPLOYED_HOSTS, ENVIRONMENT, PREVIEW_WORKER } from "~/src/modules/_core/constants/api"

import { DOCUMENT_FILE_NAME, IMMUTABLE_FILE_PATH_PREFIXES } from "~/src/data/static-files"

import { MODE } from "~/cloudflare.config"
import { BINDING_TYPE, readWorker, resourceIds, secretNames, textValues } from "~/scripts/cloudflare-config"
import { APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const VARIABLE_NAME = /^[A-Z][A-Z0-9_]*(?==)/gmu
const AFFONSO_PROGRAM_ID = "AFFONSO_PROGRAM_ID"
const UNKNOWN_MODE = "staging"
const CONFIG_PACKAGE = "cf/config"
const IMPORT_SOURCE = /^import .* from "(?<source>[^"]+)"$/gmu
const DEPLOYED_MODES = [ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION] as const
const LOCAL_MODES = [ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.TEST] as const
const RESOURCE_TYPES = new Set<string>([BINDING_TYPE.D1, BINDING_TYPE.KV, BINDING_TYPE.R2])
const REGULAR_EXPRESSION_CHARACTER = /[-/\\^$*+?.()|[\]{}]/gu

const sorted = (names: readonly string[]): string[] => names.toSorted((left, right) => left.localeCompare(right))

const WORKER_SOURCES = globSync(["src/**/*.{ts,tsx}", "e2e/data/**/*.ts"]).filter(
  (file) => !file.endsWith(".d.ts") && !/(?:^|\/)__test__\/|\.test\.|^src\/platform\/testing\/mocks\//u.test(file),
)
const BUILD_SOURCES = globSync(["src/**/*.{ts,tsx}", "scripts/**/*.ts", "e2e/**/*.ts", "vite.config.ts"]).filter(
  (file) => !file.endsWith(".d.ts") && statSync(file).isFile(),
)
const ENV_READ = /(?<!(?:process|meta)\.)\benv(?:\.(?<dotted>[A-Z][A-Z\d_]*)\b|\[\s*["'`](?<quoted>[A-Z][A-Z\d_]*)["'`]\s*\])/gu
const BUILD_VARIABLE_READ =
  /import\.meta\.env(?:\.(?<dotted>VITE_[A-Z\d][A-Z\d_]*)\b|\[\s*["'`](?<quoted>VITE_[A-Z\d][A-Z\d_]*)["'`]\s*\])/gu
const BUILD_VARIABLE_DECLARATION = /^\s*readonly (?<name>VITE_[A-Z\d_]*)\??:/gmu

const readsOf = (files: readonly string[], pattern: RegExp): string[] =>
  sorted([
    ...new Set(
      files.flatMap((file) =>
        [...readFileSync(file, "utf8").matchAll(pattern)].map(({ groups }) => groups?.["dotted"] ?? groups?.["quoted"] ?? ""),
      ),
    ),
  ])

const DECLARED_BINDINGS = sorted([...new Set(Object.values(ENVIRONMENT).flatMap((mode) => Object.keys(readWorker(mode).env)))])
const WORKER_TEXT = WORKER_SOURCES.map((file) => readFileSync(file, "utf8")).join("\n")
const DECLARED_BUILD_VARIABLES = sorted(
  [...readFileSync("vite-env.d.ts", "utf8").matchAll(BUILD_VARIABLE_DECLARATION)].map(({ groups }) => groups?.["name"] ?? ""),
)

const isReadByWorker = (name: string): boolean => new RegExp(`\\b${name}\\b`, "u").test(WORKER_TEXT)

const variableNames = (file: string): string[] => sorted(readFileSync(file, "utf8").match(VARIABLE_NAME) ?? [])

const resourceBindings = (mode: string): string[] =>
  sorted(
    Object.entries(readWorker(mode).env)
      .filter(([, binding]) => RESOURCE_TYPES.has(binding.type))
      .map(([name]) => name),
  )

const resourcesOf = (mode: string): (string | undefined)[] => resourceIds(mode).map(({ resource }) => resource)

const devOptionsOf = (mode: string): unknown[] => Object.values(readWorker(mode).env).filter((binding) => "dev" in binding)

const { htmlHandling: HTML_HANDLING, runWorkerFirst: WORKER_FIRST } = readWorker(ENVIRONMENT.PRODUCTION).assets

const matchesRule = (rule: string, pathname: string): boolean =>
  new RegExp(
    `^${rule
      .replace(/^!/u, "")
      .split("*")
      .map((literal) => literal.replaceAll(REGULAR_EXPRESSION_CHARACTER, String.raw`\$&`))
      .join(".*")}$`,
    "u",
  ).test(pathname)

const rulesFor = (pathname: string): string[] => WORKER_FIRST.filter((rule) => matchesRule(rule, pathname))

const STATIC_FILES = [
  ...IMMUTABLE_FILE_PATH_PREFIXES.map((prefix) => `${prefix}index-D6V8qOfL.js`),
  "/robots.txt",
  "/llms.txt",
  "/favicon.ico",
  "/images/logo.png",
]

const PAGES = [ROUTES.HOME, ROUTES.DOCS.INDEX, ROUTES.COURSES, "/pl-PL/docs/getting-started"]

describe("the bindings cloudflare.config.ts declares", () => {
  it("declares every binding, secret and variable the Worker reads from env", () => {
    expect(readsOf(WORKER_SOURCES, ENV_READ).filter((name) => !DECLARED_BINDINGS.includes(name))).toStrictEqual([])
  })

  it("declares no binding, secret or variable the Worker never reads", () => {
    expect(DECLARED_BINDINGS.filter((name) => !isReadByWorker(name))).toStrictEqual([])
  })
})

describe("cloudflare.config.ts", () => {
  it.each([ENVIRONMENT.DEVELOPMENT, ...DEPLOYED_MODES])(
    "declares in %s the secrets of .env.example that Drizzle Kit's D1 HTTP driver alone does not read",
    (mode) => {
      const declared = new Set([...secretNames(mode), ...Object.values(D1_HTTP_VARIABLES)])

      expect(sorted([...declared])).toStrictEqual(variableNames(".env.example"))
    },
  )

  it("declares the secrets of .env.test in the test Worker", () => {
    expect(sorted(secretNames(ENVIRONMENT.TEST))).toStrictEqual(variableNames(".env.test"))
  })

  it.each([...DEPLOYED_MODES, ENVIRONMENT.TEST])("binds the D1 databases, KV namespaces and R2 buckets of development in %s", (mode) => {
    expect(resourceBindings(mode)).toStrictEqual(resourceBindings(ENVIRONMENT.DEVELOPMENT))
  })

  it("imports nothing but cf/config, because the Vite plugin refuses to serve the files cloudflare.config.ts imports", () => {
    expect([...readFileSync("cloudflare.config.ts", "utf8").matchAll(IMPORT_SOURCE)].map(({ groups }) => groups?.["source"])).toStrictEqual(
      [CONFIG_PACKAGE],
    )
  })

  it("names its modes as ENVIRONMENT does", () => {
    expect(MODE).toStrictEqual(ENVIRONMENT)
  })

  it.each(LOCAL_MODES)("names the %s Worker after APP_SLUG and the mode", (mode) => {
    expect(readWorker(mode).name).toBe(`${APP_SLUG}-${mode}`)
  })

  it("names the production Worker APP_SLUG", () => {
    expect(readWorker(ENVIRONMENT.PRODUCTION).name).toBe(APP_SLUG)
  })
})

describe("the Workers of cloudflare.config.ts", () => {
  it("gives every mode a Worker of its own", () => {
    const names = Object.values(ENVIRONMENT).map((mode) => readWorker(mode).name)

    expect(new Set(names).size).toBe(names.length)
  })

  it("names the preview Worker as the preview build expects, so its pull request aliases are trusted there, with version URLs on", () => {
    expect(readWorker(ENVIRONMENT.PREVIEW)).toMatchObject({ name: PREVIEW_WORKER, previewUrls: true })
  })

  it.each(DEPLOYED_MODES)("names every resource of %s, so cf deploy --no-provision never creates one", (mode) => {
    expect(resourcesOf(mode)).not.toContain(undefined)
  })

  it.each(LOCAL_MODES)("runs %s on local resources only", (mode) => {
    expect(devOptionsOf(mode)).toStrictEqual([])
  })

  it.each(DEPLOYED_MODES)("shares no database, namespace or bucket between development or test and %s", (mode) => {
    const deployed = new Set(resourcesOf(mode))

    expect(LOCAL_MODES.flatMap((local) => resourcesOf(local)).filter((resource) => deployed.has(resource))).toStrictEqual([])
  })

  it("shares no database, namespace or bucket between preview and production", () => {
    const preview = new Set(resourcesOf(ENVIRONMENT.PREVIEW))

    expect(resourcesOf(ENVIRONMENT.PRODUCTION).filter((resource) => preview.has(resource))).toStrictEqual([])
  })

  it.each([ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.PREVIEW])("leaves affiliate tracking off in %s, which takes no real payments", (mode) => {
    expect(textValues(mode)).not.toHaveProperty(AFFONSO_PROGRAM_ID)
  })

  it("tracks affiliate referrals in production with a programme ID of its own, not the browser tests' dummy", () => {
    const production = textValues(ENVIRONMENT.PRODUCTION)[AFFONSO_PROGRAM_ID]

    expect(production).toEqual(expect.any(String))
    expect(production).not.toBe(textValues(ENVIRONMENT.TEST)[AFFONSO_PROGRAM_ID])
  })

  it.each(DEPLOYED_MODES)("serves %s on its host in DEPLOYED_HOSTS", (mode) => {
    expect(readWorker(mode)).toMatchObject({ domains: [DEPLOYED_HOSTS[mode]] })
  })

  it.each(LOCAL_MODES)("serves %s on no domain", (mode) => {
    expect(readWorker(mode)).not.toHaveProperty("domains")
  })

  it("refuses a mode it has no Worker for", () => {
    expect(() => readWorker(UNKNOWN_MODE)).toThrow(UNKNOWN_MODE)
  })

  it.each(Object.values(ENVIRONMENT))("serves the same assets in %s", (mode) => {
    expect(readWorker(mode).assets).toStrictEqual(readWorker(ENVIRONMENT.PRODUCTION).assets)
  })

  it.each(STATIC_FILES)(
    "names %s in no runWorkerFirst rule, so Cloudflare serves the file when this version has it and asks the Worker when it does not",
    (pathname) => {
      expect(rulesFor(pathname)).toStrictEqual([])
    },
  )

  it("writes no negative runWorkerFirst rule, under which Cloudflare answers a missing file itself with the caching of public/_headers", () => {
    expect(WORKER_FIRST.filter((rule) => rule.startsWith("!"))).toStrictEqual([])
  })

  it.each(PAGES)("serves no HTML file at the address of %s, so the Worker answers every page", (pathname) => {
    expect(HTML_HANDLING).toBe("none")
    expect(rulesFor(pathname)).toStrictEqual([])
  })

  it.each([`/${DOCUMENT_FILE_NAME}`, `${ROUTES.DOCS.INDEX}/${DOCUMENT_FILE_NAME}`, "/pl-PL/terms.html"])(
    "runs the Worker first for %s, so a prerendered page's file is never served under its own name without the Worker's headers",
    (pathname) => {
      expect(rulesFor(pathname)).not.toStrictEqual([])
    },
  )
})

describe("vite-env.d.ts", () => {
  it("declares every import.meta.env.VITE_ value the build reads, and reads every one it declares", () => {
    expect(readsOf(BUILD_SOURCES, BUILD_VARIABLE_READ)).toStrictEqual(DECLARED_BUILD_VARIABLES)
  })
})
