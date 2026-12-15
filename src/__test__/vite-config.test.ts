import type { PluginOption } from "vite-plus"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { LOCAL_STATE } from "~/src/data/local-server"
import { SONAR_COVERAGE, SONAR_LINTED_RULES, SONAR_PLUGIN, SONAR_STAND_IN_RULES, SONAR_TYPE_AWARE_RULES } from "~/src/data/sonar"

import { shouldPrerender } from "~/src/lib/prerender"

import { ROUTES } from "~/src/routes"
import viteConfig, { VITE_PLUGINS } from "~/vite.config"

const cloudflare = vi.hoisted(() => vi.fn(() => [{ name: "cloudflare" }]))
const tanstackStart = vi.hoisted(() => vi.fn(() => [{ name: "tanstack-start" }]))

vi.mock(import("@cloudflare/vite-plugin"), () => ({ cloudflare }))
vi.mock(import("@tanstack/react-start/plugin/vite"), () => ({ tanstackStart }))
vi.mock("@tailwindcss/vite", () => ({ default: () => [{ name: "tailwindcss" }] }))
vi.mock("@vitejs/plugin-react", () => ({ default: () => [{ name: "react" }] }))
vi.mock(import("fumadocs-mdx/vite"), () => ({ fumadocsMdx: () => [{ name: "fumadocs-mdx" }] }))

const splitBehaviorSchema = zod.custom<(params: { readonly routeId: string }) => unknown>((value) => typeof value === "function")

const codeSplittingSchema = zod.object({ codeSplittingOptions: zod.object({ splitBehavior: splitBehaviorSchema }) })

const splitOptionsSchema = zod.tuple([zod.object({ router: codeSplittingSchema })])

const namesOf = async (option: PluginOption): Promise<string[]> => {
  const plugin = await option

  if (Array.isArray(plugin)) {
    const names = await Promise.all(plugin.map((nested) => namesOf(nested)))

    return names.flat()
  }

  return plugin === false || plugin === null || plugin === undefined ? [] : [plugin.name]
}

const severitySchema = zod.union([zod.literal("error"), zod.tuple([zod.literal("error")], zod.unknown())])

const lintBlockSchema = zod.object({ jsPlugins: zod.array(zod.string()), rules: zod.record(zod.string(), zod.unknown()) })

const lintSchema = zod.object({ lint: lintBlockSchema })

const VITE_PLUS_PLUGIN_PREFIX = "vite-plus:"

const loadedPlugins = async (mode: string): Promise<string[]> => {
  const names = await namesOf(viteConfig({ command: "build", mode }).plugins ?? [])

  return names.filter((name) => !name.startsWith(VITE_PLUS_PLUGIN_PREFIX))
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("the Vite plugins", () => {
  it("loads every plugin of a build in order, the Worker first and the deployed Worker after prerendering", async () => {
    vi.stubEnv("VITEST", "false")

    expect(await loadedPlugins(ENVIRONMENT.PRODUCTION)).toStrictEqual([
      "cloudflare",
      "fumadocs-mdx",
      "saasyland:fumadocs-bundled",
      "saasyland:content-indexes",
      "saasyland:changelog-pages",
      "saasyland:dev-warmup",
      "saasyland:dev-site-icons",
      "saasyland:repository-facts",
      "unused-primitives",
      "tailwindcss",
      "tanstack-start",
      "react",
      "saasyland:zod-config-chunk",
      "saasyland:worker-locale-messages",
      "saasyland:deployed-worker",
      "saasyland:polar-sdk-optional-peers",
    ])
  })

  it("loads only the content indexes, the repository facts and React under Vitest", async () => {
    expect(await loadedPlugins(ENVIRONMENT.TEST)).toStrictEqual(["saasyland:content-indexes", "saasyland:repository-facts", "react"])
    expect(VITE_PLUGINS.filter(({ vitest }) => vitest)).toHaveLength(3)
  })

  it("runs the test build on its own local state and no remote binding", async () => {
    vi.stubEnv("VITEST", "false")

    await loadedPlugins(ENVIRONMENT.TEST)

    expect(cloudflare).toHaveBeenLastCalledWith({
      inspectorPort: false,
      persistState: { path: LOCAL_STATE.TEST },
      remoteBindings: false,
    })
  })

  it.each([ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION])(
    "keeps the state of %s in .cloudflare/state and never connects a remote binding",
    async (environment) => {
      vi.stubEnv("VITEST", "false")

      await loadedPlugins(environment)

      expect(cloudflare).toHaveBeenLastCalledWith(expect.objectContaining({ persistState: true, remoteBindings: false }))
    },
  )

  it("prerenders the pages it can crawl, splits route code, ignores route tests and keeps the ORM out of the browser", async () => {
    vi.stubEnv("VITEST", "false")

    await loadedPlugins(ENVIRONMENT.PRODUCTION)

    const anyFunction: unknown = expect.any(Function)

    expect(tanstackStart).toHaveBeenLastCalledWith({
      importProtection: { client: { specifiers: [/^drizzle-orm(?:\/|$)/u] } },
      prerender: { autoStaticPathsDiscovery: true, crawlLinks: true, enabled: true, filter: shouldPrerender },
      router: {
        codeSplittingOptions: { splitBehavior: anyFunction },
        routeFileIgnorePattern: "__test__",
      },
    })
  })

  it.each([
    { groupings: [["loader", "component"], ["errorComponent"], ["notFoundComponent"]], routeId: `${ROUTES.ADMIN.ORDERS}/` },
    { groupings: [["loader", "component"], ["errorComponent"], ["notFoundComponent"]], routeId: ROUTES.APP.BILLING },
    { groupings: [["component"], ["loader"], ["errorComponent"], ["notFoundComponent"]], routeId: "/_site/_marketing/courses/" },
  ])("keeps the loader of $routeId with its component only inside the workspaces", async ({ groupings, routeId }) => {
    vi.stubEnv("VITEST", "false")

    await loadedPlugins(ENVIRONMENT.PRODUCTION)

    const [options] = splitOptionsSchema.parse(tanstackStart.mock.lastCall)
    const { splitBehavior } = options.router.codeSplittingOptions
    expect(splitBehavior({ routeId })).toStrictEqual(groupings)
  })
})

describe("the Sonar rules", () => {
  const { lint } = lintSchema.parse(viteConfig({ command: "build", mode: ENVIRONMENT.TEST }))

  it("loads SonarSource's plugin through the adapter that refuses to run when src/data/sonar.ts drifts from its recommended set", () => {
    expect(lint.jsPlugins).toContain("./scripts/sonar-lint-plugin.ts")
  })

  it("turns on each recommended Sonar rule that runs without types, and each type-aware one that still checks what it can see", () => {
    const sonarRules = Object.entries(lint.rules).filter(([rule]) => rule.startsWith(`${SONAR_PLUGIN}/`))

    expect(sonarRules).toStrictEqual(SONAR_LINTED_RULES.map((rule) => [`${SONAR_PLUGIN}/${rule}`, "error"]))
  })

  it("turns on as an error each oxlint rule that stands in for a type-aware Sonar rule", () => {
    expect(SONAR_STAND_IN_RULES.filter((rule) => !severitySchema.safeParse(lint.rules[rule]).success)).toStrictEqual([])
    expect(lint.rules["typescript/require-array-sort-compare"]).toStrictEqual(["error", { ignoreStringArrays: false }])
    expect(lint.rules["typescript/strict-boolean-expressions"]).toStrictEqual(["error", { allowNumber: false }])
  })

  it("fails a test that asserts nothing, which stands in for Sonar's assertions-in-tests", () => {
    const assertionsSchema = zod.object({ requireAssertions: zod.boolean() })
    const { test } = zod
      .object({ test: zod.object({ expect: assertionsSchema }) })
      .parse(viteConfig({ command: "build", mode: ENVIRONMENT.TEST }))

    expect(SONAR_TYPE_AWARE_RULES["assertions-in-tests"]).toStrictEqual({
      by: SONAR_COVERAGE.TEST_RUN,
      options: ["expect.requireAssertions"],
    })
    expect(test.expect.requireAssertions).toBe(true)
  })
})
