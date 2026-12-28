import { existsSync, readFileSync } from "node:fs"
import type { PluginOption } from "vite-plus"
import { describe, expect, it, vi } from "vite-plus/test"

import { shouldPrerender } from "~/src/integrations/cloudflare-workers/workers.prerender"
import { SONARQUBE } from "~/src/integrations/sonarqube/sonarqube.constants"
import { TAILWINDCSS } from "~/src/integrations/tailwindcss/tailwindcss.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"
import { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"
import { repositoryZodSchemas } from "~/src/modules/_core/zod/repository"

import { entryChunkOf } from "~/src/lib/build/entry-chunk.vite"
import { analyzeModule } from "~/src/lib/features/module-bindings"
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

const namesOf = async (option: PluginOption): Promise<string[]> => {
  const plugin = await option

  if (Array.isArray(plugin)) {
    const names = await Promise.all(plugin.map((nested) => namesOf(nested)))

    return names.flat()
  }

  return typeof plugin === "object" && plugin ? [plugin.name] : []
}

const importsEffect = (file: string): boolean => {
  if (existsSync(file)) {
    const { bindings } = analyzeModule({ file, source: readFileSync(file, "utf8") })

    return bindings.some(
      (binding) =>
        binding.kind === SYNTAX_TREE.BINDING_KIND.IMPORT &&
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

const workerOutput = (mode: string) => viteConfig({ command: "build", mode }).environments?.["ssr"]?.build?.rolldownOptions?.output

describe("the Vite plugins", () => {
  it("loads every plugin of a build in order, the Worker first and the deployed Worker after prerendering", async () => {
    vi.stubEnv("VITEST", "false")

    await expect(loadedPlugins(ENVIRONMENT.NAME.PRODUCTION)).resolves.toStrictEqual([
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
    await expect(loadedPlugins(ENVIRONMENT.NAME.TEST)).resolves.toStrictEqual([
      "saasyland:blog-covers",
      "saasyland:content-indexes",
      "react",
      "saasyland:worker-locale-messages",
      "saasyland:precompiled-messages",
    ])
    expect(VITE_PLUGINS.filter(({ vitest }) => vitest)).toHaveLength(3)
  })

  it("puts the zod configuration in the browser's zod chunk first, so jitless is set before any chunk builds a schema, then groups what the entry script loads", () => {
    const { environments } = viteConfig({ command: "build", mode: ENVIRONMENT.NAME.PRODUCTION })

    expect(environments?.["client"]?.build?.rolldownOptions?.output).toStrictEqual({
      codeSplitting: {
        groups: [
          { name: "zod", test: /[\\/]src[\\/]integrations[\\/]zod[\\/]zod\.config\.ts$/u },
          { includeDependenciesRecursively: false, name: entryChunkOf },
        ],
      },
    })
  })

  it("gives the app a chunk of its own beside the test doubles, so the test build measures the code that a deployed Worker loads at its start", () => {
    expect(workerOutput(ENVIRONMENT.NAME.TEST)).toStrictEqual({
      codeSplitting: { groups: [{ name: "application", test: /[\\/]src[\\/]server\.ts$/u }] },
    })
    expect(workerOutput(ENVIRONMENT.NAME.PRODUCTION)).toStrictEqual({ codeSplitting: { groups: [] } })
  })

  it("runs the test build on its own local state and no remote binding", async () => {
    vi.stubEnv("VITEST", "false")

    await loadedPlugins(ENVIRONMENT.NAME.TEST)

    expect(cloudflare).toHaveBeenLastCalledWith({
      inspectorPort: false,
      persistState: { path: LOCAL_SERVER.STATE.TEST },
      remoteBindings: false,
    })
  })

  it.each([ENVIRONMENT.NAME.DEVELOPMENT, ENVIRONMENT.NAME.PREVIEW, ENVIRONMENT.NAME.PRODUCTION])(
    "keeps the state of %s in .cloudflare/state and never connects a remote binding",
    async (environment) => {
      vi.stubEnv("VITEST", "false")

      await loadedPlugins(environment)

      expect(cloudflare).toHaveBeenLastCalledWith(expect.objectContaining({ persistState: true, remoteBindings: false }))
    },
  )

  it("prerenders the pages it can crawl, splits route code, ignores route tests, checks the route tree and keeps the ORM out of the browser", async () => {
    vi.stubEnv("VITEST", "false")

    await loadedPlugins(ENVIRONMENT.NAME.PRODUCTION)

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
      routeId: `${ROUTES.ADMIN.ORDERS.INDEX}/`,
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

      await loadedPlugins(ENVIRONMENT.NAME.PRODUCTION)

      const [options] = repositoryZodSchemas.splitOptions.parse(tanstackStart.mock.lastCall)
      const { splitBehavior } = options.router.codeSplittingOptions

      expect(splitBehavior({ routeId })).toStrictEqual(groupings)
    },
  )
})

describe("the Sonar rules", () => {
  const { lint } = repositoryZodSchemas.lint.parse(viteConfig({ command: "build", mode: ENVIRONMENT.NAME.TEST }))
  const standIns = Object.values(SONARQUBE.STAND_INS).flat()

  it("loads SonarSource's plugin", () => {
    expect(lint.jsPlugins).toContain("eslint-plugin-sonarjs")
  })

  it("turns on as an error each recommended Sonar rule that runs in the linter", () => {
    const sonarRules = Object.entries(lint.rules).filter(([rule]) => rule.startsWith(`${SONARQUBE.PLUGIN}/`))

    expect(sonarRules).toStrictEqual(SONARQUBE.RULES.map((rule) => [`${SONARQUBE.PLUGIN}/${rule}`, "error"]))
  })

  it("turns off no oxlint rule that stands in for a Sonar rule, and gives two of them stricter options", () => {
    const configured = standIns.filter((rule) => Object.hasOwn(lint.rules, rule))

    expect(configured.filter((rule) => !repositoryZodSchemas.severity.safeParse(lint.rules[rule]).success)).toStrictEqual([])
    expect(lint.rules["typescript/require-array-sort-compare"]).toStrictEqual(["error", { ignoreStringArrays: false }])
    expect(lint.rules["typescript/strict-boolean-expressions"]).toStrictEqual([
      "error",
      { allowNullableString: true, allowNumber: false, allowString: false },
    ])
  })

  it("fails a test that asserts nothing, which stands in for Sonar's assertions-in-tests", () => {
    const { test } = repositoryZodSchemas.assertions.parse(viteConfig({ command: "build", mode: ENVIRONMENT.NAME.TEST }))

    expect(SONARQUBE.STAND_INS["assertions-in-tests"]).toStrictEqual(["expect.requireAssertions"])
    expect(test.expect.requireAssertions).toBe(true)
  })
})

describe("the Tailwind classes", () => {
  it("lints them against the stylesheet the formatter sorts them with", () => {
    const { fmt } = repositoryZodSchemas.format.parse(viteConfig({ command: "build", mode: ENVIRONMENT.NAME.TEST }))

    expect(fmt.sortTailwindcss.stylesheet).toBe(TAILWINDCSS.STYLESHEET)
  })
})

const OXLINT_CATEGORIES = ["correctness", "nursery", "pedantic", "perf", "restriction", "style", "suspicious"]

describe("the lint rules", () => {
  it("turns every oxlint category on as an error", () => {
    const { lint } = repositoryZodSchemas.lintCategories.parse(viteConfig({ command: "build", mode: ENVIRONMENT.NAME.TEST }))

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
