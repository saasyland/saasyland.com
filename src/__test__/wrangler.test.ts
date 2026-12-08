import { type Node, findNodeAtLocation, getNodeValue, parseTree } from "jsonc-parser"
import { readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { DOCUMENT_FILE_NAME, IMMUTABLE_FILE_PATH_PREFIXES } from "~/src/data/static-files"

import { ROUTES } from "~/src/routes"
import * as server from "~/src/server"

const WRANGLER = readFileSync("wrangler.jsonc", "utf8")
const SECRET_NAME = /[A-Z][A-Z0-9_]*/gu
const VARIABLE_NAME = /^[A-Z][A-Z0-9_]*(?==)/gmu
const AFFONSO_PROGRAM_ID = "AFFONSO_PROGRAM_ID"

const bindingListSchema = zod.array(zod.object({ binding: zod.string() })).default([])
const environmentBindingsSchema = zod.object({
  d1_databases: bindingListSchema,
  kv_namespaces: bindingListSchema,
  r2_buckets: bindingListSchema,
})

const nodeAt = (path: string[]): Node => {
  const tree = parseTree(WRANGLER)
  if (tree === undefined) {
    throw new Error("wrangler.jsonc does not parse")
  }
  const node = findNodeAtLocation(tree, path)
  if (node === undefined) {
    throw new Error(`wrangler.jsonc has no ${path.join(".")}`)
  }
  return node
}

const secretNames = (environment: string): string[] => {
  const { length, offset } = nodeAt(["env", environment, "secrets", "required"])

  return WRANGLER.slice(offset, offset + length).match(SECRET_NAME) ?? []
}

const bindingNames = (environment: string): Record<string, string[]> => {
  const bindings = environmentBindingsSchema.parse(getNodeValue(nodeAt(["env", environment])))

  return Object.fromEntries(Object.entries(bindings).map(([kind, entries]) => [kind, entries.map(({ binding }) => binding)]))
}

const entrypointSchema = zod.object({ cache: zod.object({ enabled: zod.boolean() }), type: zod.string() })
const entrypointsSchema = zod.record(zod.string(), entrypointSchema)
const settingsSchema = zod.record(zod.string(), zod.unknown())

const remoteFlag = zod.boolean()
const databaseSchema = zod.object({ database_id: zod.string(), remote: remoteFlag })
const namespaceSchema = zod.object({ id: zod.string(), remote: remoteFlag })
const bucketSchema = zod.object({ bucket_name: zod.string(), remote: remoteFlag })
const resourceSchema = zod.object({
  d1_databases: zod.array(databaseSchema),
  kv_namespaces: zod.array(namespaceSchema),
  r2_buckets: zod.array(bucketSchema),
})

const resourcesOf = (environment: string) => {
  const {
    d1_databases: databases,
    kv_namespaces: namespaces,
    r2_buckets: buckets,
  } = resourceSchema.parse(getNodeValue(nodeAt(["env", environment])))

  return {
    ids: [
      ...databases.map(({ database_id: id }) => id),
      ...namespaces.map(({ id }) => id),
      ...buckets.map(({ bucket_name: name }) => name),
    ],
    remote: [...databases, ...namespaces, ...buckets].map(({ remote }) => remote),
  }
}

const variableNames = (file: string): string[] => readFileSync(file, "utf8").match(VARIABLE_NAME) ?? []

const programId = (environment: string): unknown => getNodeValue(nodeAt(["env", environment, "vars", AFFONSO_PROGRAM_ID]))

const REGULAR_EXPRESSION_CHARACTER = /[-/\\^$*+?.()|[\]{}]/gu

const assetsSchema = zod.object({ html_handling: zod.string(), run_worker_first: zod.array(zod.string()) })

const { html_handling: HTML_HANDLING, run_worker_first: WORKER_FIRST } = assetsSchema.parse(getNodeValue(nodeAt(["assets"])))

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

describe("wrangler.jsonc", () => {
  it.each([ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION])(
    "requires the secrets of .env.example in %s, in the same order",
    (environment) => {
      expect(secretNames(environment)).toStrictEqual(variableNames(".env.example"))
    },
  )

  it("requires the secrets of .env.test in the test Worker, in the same order", () => {
    expect(secretNames(ENVIRONMENT.TEST)).toStrictEqual(variableNames(".env.test"))
  })

  it.each([ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION, ENVIRONMENT.TEST])(
    "binds the D1 databases, KV namespaces and R2 buckets of development in %s",
    (environment) => {
      expect(bindingNames(environment)).toStrictEqual(bindingNames(ENVIRONMENT.DEVELOPMENT))
    },
  )

  it("runs bun run dev on a local D1 database, KV namespace and R2 buckets, never a remote one", () => {
    expect(resourcesOf(ENVIRONMENT.DEVELOPMENT).remote.every((remote) => !remote)).toBe(true)
  })

  it.each([ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION])(
    "shares no database, namespace or bucket between development and %s",
    (environment) => {
      const deployed = new Set(resourcesOf(environment).ids)

      expect(resourcesOf(ENVIRONMENT.DEVELOPMENT).ids.filter((id) => deployed.has(id))).toStrictEqual([])
    },
  )

  it.each([ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.PREVIEW])(
    "leaves affiliate tracking off in %s, which takes no real payments",
    (environment) => {
      expect(getNodeValue(nodeAt(["env", environment]))).not.toHaveProperty("vars")
    },
  )

  it("tracks affiliate referrals in production with a programme ID of its own, not the browser tests' dummy", () => {
    expect(programId(ENVIRONMENT.PRODUCTION)).toEqual(expect.any(String))
    expect(programId(ENVIRONMENT.PRODUCTION)).not.toBe(programId(ENVIRONMENT.TEST))
  })

  it.each(STATIC_FILES)(
    "names %s in no run_worker_first rule, so Cloudflare serves the file when this version has it and asks the Worker when it does not",
    (pathname) => {
      expect(rulesFor(pathname)).toStrictEqual([])
    },
  )

  it("writes no negative run_worker_first rule, under which Cloudflare answers a missing file itself with the caching of public/_headers", () => {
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

  it.each([ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION])("serves %s on its host in DEPLOYED_HOSTS", (environment) => {
    expect(getNodeValue(nodeAt(["env", environment, "routes"]))).toEqual([{ custom_domain: true, pattern: DEPLOYED_HOSTS[environment] }])
  })

  it("caches only the entrypoint that reads prerendered pages, never the one that answers each request, and no version's pages in another", () => {
    const entrypoints = entrypointsSchema.parse(getNodeValue(nodeAt(["exports"])))

    expect(getNodeValue(nodeAt(["cache"]))).toEqual({ enabled: true })
    expect(entrypoints).toStrictEqual({
      PrerenderedDocuments: { cache: { enabled: true }, type: "worker" },
      default: { cache: { enabled: false }, type: "worker" },
    })
    expect(Object.keys(server)).toStrictEqual(expect.arrayContaining(Object.keys(entrypoints)))
  })

  it.each(Object.values(ENVIRONMENT))("gives the %s Worker the caching of every other environment", (environment) => {
    const settings = settingsSchema.parse(getNodeValue(nodeAt(["env", environment])))

    expect(settings).not.toHaveProperty("cache")
    expect(settings).not.toHaveProperty("exports")
  })
})
