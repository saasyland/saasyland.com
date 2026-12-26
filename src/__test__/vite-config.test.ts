import { existsSync, readFileSync } from "node:fs"
import type { PluginOption } from "vite-plus"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { shouldPrerender } from "~/src/integrations/cloudflare-workers/workers.prerender"
import { SONAR_PLUGIN, SONAR_RULES, SONAR_STAND_INS } from "~/src/integrations/sonarqube/sonarqube.constants"
import { TAILWIND_STYLESHEET } from "~/src/integrations/tailwindcss/tailwindcss.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { LOCAL_STATE } from "~/src/modules/_core/constants/local-server"

import { BINDING_KIND, analyzeModule } from "~/src/lib/features/module-bindings"
import { EFFECT_IMPORTS, EFFECT_SYSTEMS } from "~/src/lib/lint/effect-systems"

import { ROUTES } from "~/src/routes"
import viteConfig, { VITE_PLUGINS } from "~/vite.config"

const cloudflare = vi.hoisted(() => vi.fn<() => { name: string }[]>(() => [{ name: "cloudflare" }]))
const tanstackStart = vi.hoisted(() => vi.fn<() => { name: string }[]>(() => [{ name: "tanstack-start" }]))

vi.mock(import("@cloudflare/vite-plugin"), () => ({ cloudflare }))
vi.mock(import("@tanstack/react-start/plugin/vite"), () => ({ tanstackStart }))
vi.mock(import("@tailwindcss/vite"), () => ({ default: () => [{ name: "tailwindcss" }] }))
vi.mock(import("@vitejs/plugin-react"), () => ({ default: Object.assign(() => [{ name: "react" }], { preambleCode: "" }) }))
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

  return typeof plugin === "object" && plugin ? [plugin.name] : []
}

const severitySchema = zod.union([zod.literal("error"), zod.tuple([zod.literal("error")], zod.unknown())])

const lintBlockSchema = zod.object({ jsPlugins: zod.array(zod.string()), rules: zod.record(zod.string(), zod.unknown()) })

const lintSchema = zod.object({ lint: lintBlockSchema })

const importsEffect = (file: string): boolean => {
  if (existsSync(file)) {
    const { bindings } = analyzeModule({ file, source: readFileSync(file, "utf8") })

    return bindings.some(
      (binding) =>
        binding.kind === BINDING_KIND.IMPORT &&
        binding.source === EFFECT_IMPORTS.name &&
        EFFECT_IMPORTS.importNames.some((name) => binding.path.includes(name)),
    )
  }

  return false
}

const VITE_PLUS_PLUGIN_PREFIX = "vite-plus:"

const loadedPlugins = async (mode: string): Promise<string[]> => {
  const names = await namesOf(viteConfig({ command: "build", mode }).plugins ?? [])

  return names.filter((name) => !name.startsWith(VITE_PLUS_PLUGIN_PREFIX))
}

afterEach(() => {
  vi.unstubAllEnvs()
})

const workerOutput = (mode: string) => viteConfig({ command: "build", mode }).environments?.["ssr"]?.build?.rolldownOptions?.output

describe("the Vite plugins", () => {
  it("loads every plugin of a build in order, the Worker first and the deployed Worker after prerendering", async () => {
    vi.stubEnv("VITEST", "false")

    await expect(loadedPlugins(ENVIRONMENT.PRODUCTION)).resolves.toStrictEqual([
      "cloudflare",
      "fumadocs-mdx",
      "saasyland:blog-covers",
      "saasyland:content-indexes",
      "saasyland:changelog-pages",
      "saasyland:dev-warmup",
      "saasyland:dev-site-icons",
      "tailwind-sources",
      "tailwindcss",
      "tanstack-start",
      "react",
      "saasyland:worker-locale-messages",
      "saasyland:precompiled-messages",
      "saasyland:deployed-worker",
    ])
  })

  it("loads only the content indexes, the blog covers they list, React and the locale messages under Vitest", async () => {
    await expect(loadedPlugins(ENVIRONMENT.TEST)).resolves.toStrictEqual([
      "saasyland:blog-covers",
      "saasyland:content-indexes",
      "react",
      "saasyland:worker-locale-messages",
      "saasyland:precompiled-messages",
    ])
    expect(VITE_PLUGINS.filter(({ vitest }) => vitest)).toHaveLength(3)
  })

  it("puts the zod configuration in the browser's zod chunk, so jitless is set before any chunk builds a schema", () => {
    const { environments } = viteConfig({ command: "build", mode: ENVIRONMENT.PRODUCTION })

    expect(environments?.["client"]?.build?.rolldownOptions?.output).toStrictEqual({
      codeSplitting: { groups: [{ name: "zod", test: /[\\/]src[\\/]integrations[\\/]zod[\\/]zod\.config\.ts$/u }] },
    })
  })

  it("gives the app a chunk of its own beside the test doubles, so the test build measures the code that a deployed Worker loads at its start", () => {
    expect(workerOutput(ENVIRONMENT.TEST)).toStrictEqual({
      codeSplitting: { groups: [{ name: "application", test: /[\\/]src[\\/]server\.ts$/u }] },
    })
    expect(workerOutput(ENVIRONMENT.PRODUCTION)).toStrictEqual({ codeSplitting: { groups: [] } })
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

  it("prerenders the pages it can crawl, splits route code, ignores route tests, checks the route tree and keeps the ORM out of the browser", async () => {
    vi.stubEnv("VITEST", "false")

    await loadedPlugins(ENVIRONMENT.PRODUCTION)

    const anyFunction: unknown = expect.any(Function)

    expect(tanstackStart).toHaveBeenLastCalledWith({
      importProtection: { client: { specifiers: [/^drizzle-orm(?:\/|$)/u] } },
      prerender: { autoStaticPathsDiscovery: true, crawlLinks: true, enabled: true, filter: shouldPrerender },
      router: {
        codeSplittingOptions: { splitBehavior: anyFunction },
        routeFileIgnorePattern: "__test__",
        routeTreeFileHeader: [],
      },
    })
  })

  it.each([
    {
      groupings: [["loader", "component", "pendingComponent"], ["errorComponent"], ["notFoundComponent"]],
      routeId: `${ROUTES.ADMIN.ORDERS}/`,
    },
    { groupings: [["loader", "component", "pendingComponent"], ["errorComponent"], ["notFoundComponent"]], routeId: ROUTES.APP.BILLING },
    {
      groupings: [["component", "pendingComponent"], ["loader"], ["errorComponent"], ["notFoundComponent"]],
      routeId: "/_site/_marketing/courses/",
    },
  ])(
    "builds the skeleton of $routeId into its component's chunk, and keeps the loader there only inside the workspaces",
    async ({ groupings, routeId }) => {
      vi.stubEnv("VITEST", "false")

      await loadedPlugins(ENVIRONMENT.PRODUCTION)

      const [options] = splitOptionsSchema.parse(tanstackStart.mock.lastCall)
      const { splitBehavior } = options.router.codeSplittingOptions

      expect(splitBehavior({ routeId })).toStrictEqual(groupings)
    },
  )
})

describe("the Sonar rules", () => {
  const { lint } = lintSchema.parse(viteConfig({ command: "build", mode: ENVIRONMENT.TEST }))
  const standIns = Object.values(SONAR_STAND_INS).flat()

  it("loads SonarSource's plugin", () => {
    expect(lint.jsPlugins).toContain("eslint-plugin-sonarjs")
  })

  it("turns on as an error each recommended Sonar rule that runs in the linter", () => {
    const sonarRules = Object.entries(lint.rules).filter(([rule]) => rule.startsWith(`${SONAR_PLUGIN}/`))

    expect(sonarRules).toStrictEqual(SONAR_RULES.map((rule) => [`${SONAR_PLUGIN}/${rule}`, "error"]))
  })

  it("turns off no oxlint rule that stands in for a Sonar rule, and gives two of them stricter options", () => {
    const configured = standIns.filter((rule) => Object.hasOwn(lint.rules, rule))

    expect(configured.filter((rule) => !severitySchema.safeParse(lint.rules[rule]).success)).toStrictEqual([])
    expect(lint.rules["typescript/require-array-sort-compare"]).toStrictEqual(["error", { ignoreStringArrays: false }])
    expect(lint.rules["typescript/strict-boolean-expressions"]).toStrictEqual([
      "error",
      { allowNullableString: true, allowNumber: false, allowString: false },
    ])
  })

  it("fails a test that asserts nothing, which stands in for Sonar's assertions-in-tests", () => {
    const assertionsSchema = zod.object({ requireAssertions: zod.boolean() })
    const { test } = zod
      .object({ test: zod.object({ expect: assertionsSchema }) })
      .parse(viteConfig({ command: "build", mode: ENVIRONMENT.TEST }))

    expect(SONAR_STAND_INS["assertions-in-tests"]).toStrictEqual(["expect.requireAssertions"])
    expect(test.expect.requireAssertions).toBe(true)
  })
})

const tailwindFormatSchema = zod.object({ sortTailwindcss: zod.object({ stylesheet: zod.string() }) })

describe("the Tailwind classes", () => {
  it("lints them against the stylesheet the formatter sorts them with", () => {
    const { fmt } = zod.object({ fmt: tailwindFormatSchema }).parse(viteConfig({ command: "build", mode: ENVIRONMENT.TEST }))

    expect(fmt.sortTailwindcss.stylesheet).toBe(TAILWIND_STYLESHEET)
  })
})

const OXLINT_CATEGORIES = ["correctness", "nursery", "pedantic", "perf", "restriction", "style", "suspicious"]

describe("the lint rules", () => {
  it("turns every oxlint category on as an error", () => {
    const categories = zod.record(zod.string(), zod.string())
    const { lint } = zod.object({ lint: zod.object({ categories }) }).parse(viteConfig({ command: "build", mode: ENVIRONMENT.TEST }))

    expect(lint.categories).toStrictEqual(Object.fromEntries(OXLINT_CATEGORIES.map((category) => [category, "error"])))
  })

  it("lists in EFFECT_SYSTEMS only a file that still imports an effect, so a removed hook leaves no system behind", () => {
    expect(
      Object.keys(EFFECT_SYSTEMS)
        .filter((file) => !importsEffect(file))
        .map((file) => `remove ${file} from EFFECT_SYSTEMS`),
    ).toStrictEqual([])
  })
})
