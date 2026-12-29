import { globSync, readFileSync, statSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import {
  bucketName,
  databaseId,
  databaseName,
  readWorker,
  resourceIds,
  secretNames,
  textValues,
} from "~/src/integrations/cloudflare-workers/workers.config"
import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"
import { DRIZZLE } from "~/src/integrations/drizzle-orm/drizzle.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { VIDEO } from "~/src/modules/video/video.constants"

import { present } from "~/src/lib/testing/lib/present"

import { APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const VARIABLE_NAME = /^[A-Z][A-Z0-9_]*(?==)/gmu
const AFFONSO_PROGRAM_ID = "AFFONSO_PROGRAM_ID"
const UNKNOWN_MODE = "staging"
const DEPLOYED_MODES = [ENVIRONMENT.NAME.PREVIEW, ENVIRONMENT.NAME.PRODUCTION] as const
const LOCAL_MODES = [ENVIRONMENT.NAME.DEVELOPMENT, ENVIRONMENT.NAME.TEST] as const
const RESOURCE_TYPES = new Set<string>([WORKERS.BINDING_TYPE.D1, WORKERS.BINDING_TYPE.KV, WORKERS.BINDING_TYPE.R2])
const REGULAR_EXPRESSION_CHARACTER = /[-/\\^$*+?.()|[\]{}]/gu
const UNDERSCORED_RESOURCE_NAME = new RegExp(String.raw`\b${APP_SLUG}(?:_[a-z]+)+\b`, "gu")
const CODE_SPAN_MARK = "`"
const HYPHENATED_RESOURCE_NAME = new RegExp(
  String.raw`(?<=${CODE_SPAN_MARK}|--name )${APP_SLUG}(?:-[a-z]+)+(?=${CODE_SPAN_MARK}|\s|$)`,
  "gmu",
)
const DOCS_TEXT = globSync(["content/docs/**/*.mdx", "README.md"])
  .map((file) => readFileSync(file, "utf8"))
  .join("\n")

const sorted = (names: readonly string[]): string[] => names.toSorted((left, right) => left.localeCompare(right))

const CONFIG_IMPORT = /^import [^"]*from "(?<specifier>[^"]+)"/gmu
const CONFIG_PACKAGE = "cf/config"
const MODULE_SUFFIX = /(?:\/index)?\.ts$/u

const WORKER_SOURCES = globSync(["src/**/*.{ts,tsx}", "e2e/data/**/*.ts"]).filter(
  (file) => !file.endsWith(".d.ts") && !/(?:^|\/)__test__\/|\.test\.|^src\/lib\/testing\/mocks\//u.test(file),
)
const BUILD_SOURCES = globSync(["src/**/*.{ts,tsx}", "scripts/**/*.ts", "e2e/**/*.ts", "vite.config.ts"]).filter(
  (file) => !file.endsWith(".d.ts") && statSync(file).isFile(),
)
const ENV_READ = /(?<!(?:process|meta)\.)\benv(?:\.(?<dotted>[A-Z][A-Z\d_]*)\b|\[\s*["'`](?<quoted>[A-Z][A-Z\d_]*)["'`]\s*\])/gu
const BUILD_VARIABLE_READ =
  /import\.meta\.env(?:\.(?<dotted>VITE_[A-Z\d][A-Z\d_]*)\b|\[\s*["'`](?<quoted>VITE_[A-Z\d][A-Z\d_]*)["'`]\s*\])/gu
const BUILD_VARIABLE_DECLARATION = /^[ \t]*readonly (?<name>VITE_[A-Z\d_]*)\??:/gmu

const readsOf = ({ files, pattern }: { readonly files: readonly string[]; readonly pattern: RegExp }): string[] =>
  sorted([
    ...new Set(
      files.flatMap((file) =>
        [...readFileSync(file, "utf8").matchAll(pattern)].map(({ groups }) => groups?.["dotted"] ?? groups?.["quoted"] ?? ""),
      ),
    ),
  ])

const DECLARED_BINDINGS = sorted([...new Set(Object.values(ENVIRONMENT.NAME).flatMap((mode) => Object.keys(readWorker(mode).env)))])
const WORKER_TEXT = WORKER_SOURCES.map((file) => readFileSync(file, "utf8")).join("\n")
const DECLARED_BUILD_VARIABLES = sorted(
  [...readFileSync("src/types/vite-env.d.ts", "utf8").matchAll(BUILD_VARIABLE_DECLARATION)].map(({ groups }) => groups?.["name"] ?? ""),
)

const isReadByWorker = (name: string): boolean => new RegExp(`\\b${name}\\b`, "u").test(WORKER_TEXT)

const variableNames = (file: string): string[] => sorted(readFileSync(file, "utf8").match(VARIABLE_NAME) ?? [])

const resourceBindings = (mode: string): string[] =>
  sorted(
    Object.entries(readWorker(mode).env)
      .filter(([, binding]) => RESOURCE_TYPES.has(binding.type))
      .map(([name]) => name),
  )

const resourcesOf = (mode: string): string[] => resourceIds(mode).map(({ resource }) => resource)

const devOptionsOf = (mode: string): unknown[] => Object.values(readWorker(mode).env).filter((binding) => "dev" in binding)

const { assets } = readWorker(ENVIRONMENT.NAME.PRODUCTION)

const matchesRule = ({ pathname, rule }: { readonly pathname: string; readonly rule: string }): boolean =>
  new RegExp(
    `^${rule
      .replace(/^!/u, "")
      .split("*")
      .map((literal) => literal.replaceAll(REGULAR_EXPRESSION_CHARACTER, String.raw`\$&`))
      .join(".*")}$`,
    "u",
  ).test(pathname)

const rulesFor = (pathname: string): string[] => assets.runWorkerFirst.filter((rule) => matchesRule({ pathname, rule }))

const SERVED_FILES = [
  ...STATIC_FILES.IMMUTABLE_PATH_PREFIXES.map((prefix) => `${prefix}index-D6V8qOfL.js`),
  ROUTES.ROBOTS_TXT,
  ROUTES.LLMS_TXT,
  "/favicon.ico",
  "/images/logo.png",
]

const PAGES = [ROUTES.HOME, ROUTES.DOCS.INDEX, ROUTES.COURSES.INDEX, "/pl-PL/docs/getting-started"]

describe("the bindings cloudflare.config.ts declares", () => {
  it("declares every binding, secret and variable the Worker reads from env", () => {
    expect(readsOf({ files: WORKER_SOURCES, pattern: ENV_READ }).filter((name) => !DECLARED_BINDINGS.includes(name))).toStrictEqual([])
  })

  it("declares no binding, secret or variable the Worker never reads", () => {
    expect(DECLARED_BINDINGS.filter((name) => !isReadByWorker(name))).toStrictEqual([])
  })
})

describe("the resource names the docs type", () => {
  it("are only D1 databases and the Analytics Engine dataset that cloudflare.config.ts binds", () => {
    const bound = new Set([
      ANALYTICS_ENGINE.DATASET,
      ...Object.values(ENVIRONMENT.NAME).flatMap((mode) =>
        Object.values(readWorker(mode).env)
          .filter((binding) => binding.type === WORKERS.BINDING_TYPE.D1)
          .map(({ name }) => name),
      ),
    ])
    const typed = new Set(DOCS_TEXT.match(UNDERSCORED_RESOURCE_NAME))

    expect(sorted([...typed].filter((name) => !bound.has(name)))).toStrictEqual([])
  })

  it("are only R2 buckets and Workers that cloudflare.config.ts names, where a hyphenated name is a code span or follows --name", () => {
    const modes = Object.values(ENVIRONMENT.NAME)
    const named = new Set([
      ...modes.map((mode) => readWorker(mode).name),
      ...modes.flatMap((mode) =>
        Object.values(readWorker(mode).env)
          .filter((binding) => binding.type === WORKERS.BINDING_TYPE.R2)
          .map(({ name }) => name),
      ),
    ])
    const typed = new Set(DOCS_TEXT.match(HYPHENATED_RESOURCE_NAME))

    expect(typed).toContain(ENVIRONMENT.PREVIEW.WORKER)
    expect(sorted([...typed].filter((name) => !named.has(name)))).toStrictEqual([])
  })
})

describe("cloudflare.config.ts", () => {
  it("imports only cf/config and modules the Worker imports, so no module exists that only the config uses", () => {
    const specifiers = [...readFileSync("cloudflare.config.ts", "utf8").matchAll(CONFIG_IMPORT)].map(({ groups }) =>
      present(groups?.["specifier"]),
    )
    const modules = specifiers.filter((specifier) => specifier !== CONFIG_PACKAGE)

    expect(modules.filter((specifier) => !specifier.startsWith("./src/"))).toStrictEqual([])
    expect(modules.filter((specifier) => !WORKER_TEXT.includes(`"~/${specifier.slice(2).replace(MODULE_SUFFIX, "")}"`))).toStrictEqual([])
  })

  it.each([ENVIRONMENT.NAME.DEVELOPMENT, ...DEPLOYED_MODES])(
    "declares in %s the secrets of .env.example that Drizzle Kit's D1 HTTP driver alone does not read",
    (mode) => {
      const declared = new Set([...secretNames(mode), ...Object.values(DRIZZLE.D1_HTTP_VARIABLES)])

      expect(sorted([...declared])).toStrictEqual(variableNames(".env.example"))
    },
  )

  it("declares the secrets of .env.test in the test Worker", () => {
    expect(sorted(secretNames(ENVIRONMENT.NAME.TEST))).toStrictEqual(variableNames(".env.test"))
  })

  it.each([...DEPLOYED_MODES, ENVIRONMENT.NAME.TEST])(
    "binds the D1 databases, KV namespaces and R2 buckets of development in %s",
    (mode) => {
      expect(resourceBindings(mode)).toStrictEqual(resourceBindings(ENVIRONMENT.NAME.DEVELOPMENT))
    },
  )

  it("gives every mode a Worker of its own", () => {
    const names = Object.values(ENVIRONMENT.NAME).map((mode) => readWorker(mode).name)

    expect(new Set(names).size).toBe(names.length)
  })

  it("names the preview Worker as the preview build expects, so its pull request aliases are trusted there, with version URLs on", () => {
    expect(readWorker(ENVIRONMENT.NAME.PREVIEW)).toMatchObject({ name: ENVIRONMENT.PREVIEW.WORKER, previewUrls: true })
  })

  it.each(DEPLOYED_MODES)("names every resource of %s, so cf deploy --no-provision never creates one", (mode) => {
    expect(resourcesOf(mode)).not.toContain("")
  })

  it.each(LOCAL_MODES)("runs %s on local resources only", (mode) => {
    expect(devOptionsOf(mode)).toStrictEqual([])
  })

  it.each(DEPLOYED_MODES)("shares no database, namespace or bucket between development or test and %s", (mode) => {
    const deployed = new Set(resourcesOf(mode))

    expect(LOCAL_MODES.flatMap((local) => resourcesOf(local)).filter((resource) => deployed.has(resource))).toStrictEqual([])
  })

  it("shares no database, namespace or bucket between preview and production", () => {
    const preview = new Set(resourcesOf(ENVIRONMENT.NAME.PREVIEW))

    expect(resourcesOf(ENVIRONMENT.NAME.PRODUCTION).filter((resource) => preview.has(resource))).toStrictEqual([])
  })

  it.each([ENVIRONMENT.NAME.DEVELOPMENT, ENVIRONMENT.NAME.PREVIEW])(
    "leaves affiliate tracking off in %s, which takes no real payments",
    (mode) => {
      expect(textValues(mode)).not.toHaveProperty(AFFONSO_PROGRAM_ID)
    },
  )

  it("tracks affiliate referrals in production with a programme ID of its own, not the browser tests' dummy", () => {
    const production = textValues(ENVIRONMENT.NAME.PRODUCTION)[AFFONSO_PROGRAM_ID]

    expect(production).toStrictEqual(expect.any(String))
    expect(production).not.toBe(textValues(ENVIRONMENT.NAME.TEST)[AFFONSO_PROGRAM_ID])
  })

  it.each(DEPLOYED_MODES)("serves %s on its host in ENVIRONMENT.DEPLOYED_HOSTS", (mode) => {
    expect(readWorker(mode)).toMatchObject({ domains: [ENVIRONMENT.DEPLOYED_HOSTS[mode]] })
  })

  it.each(LOCAL_MODES)("serves %s on no domain", (mode) => {
    expect(readWorker(mode)).not.toHaveProperty("domains")
  })

  it("refuses a mode it has no Worker for", () => {
    expect(() => readWorker(UNKNOWN_MODE)).toThrow(UNKNOWN_MODE)
  })

  it.each(Object.values(ENVIRONMENT.NAME))("serves the same assets in %s", (mode) => {
    expect(readWorker(mode).assets).toStrictEqual(readWorker(ENVIRONMENT.NAME.PRODUCTION).assets)
  })

  it.each(SERVED_FILES)(
    "names %s in no runWorkerFirst rule, so Cloudflare serves the file when this version has it and asks the Worker when it does not",
    (pathname) => {
      expect(rulesFor(pathname)).toStrictEqual([])
    },
  )

  it("writes no negative runWorkerFirst rule, under which Cloudflare answers a missing file itself with the caching of its _headers rule", () => {
    expect(assets.runWorkerFirst.filter((rule) => rule.startsWith("!"))).toStrictEqual([])
  })

  it.each(PAGES)("serves no HTML file at the address of %s, so the Worker answers every page", (pathname) => {
    expect(assets.htmlHandling).toBe("none")
    expect(rulesFor(pathname)).toStrictEqual([])
  })

  it.each([`/${STATIC_FILES.DOCUMENT_FILE_NAME}`, `${ROUTES.DOCS.INDEX}/${STATIC_FILES.DOCUMENT_FILE_NAME}`, "/pl-PL/terms.html"])(
    "runs the Worker first for %s, so a prerendered page's file is never served under its own name without the Worker's headers",
    (pathname) => {
      expect(rulesFor(pathname)).not.toStrictEqual([])
    },
  )
})

describe("the resources a script reaches", () => {
  it.each(Object.values(ENVIRONMENT.NAME))("are the database and buckets that %s binds, found by their binding", (mode) => {
    const resources = new Map(resourceIds(mode).map(({ binding, resource }) => [binding, resource]))

    expect(databaseId(mode)).toBe(resources.get("DB"))
    expect(bucketName({ binding: VIDEO.MEDIA.BINDING, mode })).toBe(resources.get(VIDEO.MEDIA.BINDING))
  })

  it("include a database's name in every mode, a different one in each, which ends in the mode", () => {
    const databases = Object.values(ENVIRONMENT.NAME).map((mode) => [mode, databaseName(mode)] as const)

    expect(new Set(databases.map(([, database]) => database)).size).toBe(databases.length)
    expect(databases.filter(([mode, database]) => !database.endsWith(mode))).toStrictEqual([])
  })

  it("include a bucket's name in every mode, a different one in each", () => {
    const buckets = Object.values(ENVIRONMENT.NAME).map((mode) => bucketName({ binding: VIDEO.MEDIA.BINDING, mode }))

    expect(new Set(buckets).size).toBe(buckets.length)
  })
})

describe("src/types/vite-env.d.ts", () => {
  it("declares every import.meta.env.VITE_ value the build reads, and reads every one it declares", () => {
    expect(readsOf({ files: BUILD_SOURCES, pattern: BUILD_VARIABLE_READ })).toStrictEqual(DECLARED_BUILD_VARIABLES)
  })
})
