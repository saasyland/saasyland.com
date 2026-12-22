import { existsSync, readFileSync } from "node:fs"
import type { PluginOption } from "vite-plus"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { BINDING_KIND, analyzeModule } from "~/src/platform/features/module-bindings"
import { EFFECT_SYSTEMS } from "~/src/platform/lint/effect-systems"
import { EFFECT_IMPORTS, LINT_EXCEPTIONS, type LintException } from "~/src/platform/lint/exceptions"
import { LINT_SCOPE, LINT_SCOPE_FILES, type LintScope } from "~/src/platform/lint/scopes"
import { SONAR_COVERAGE, SONAR_LINTED_RULES, SONAR_PLUGIN, SONAR_STAND_IN_RULES, SONAR_TYPE_AWARE_RULES } from "~/src/platform/lint/sonar"
import { TAILWIND_STYLESHEET } from "~/src/platform/lint/tailwind-design"
import { LOCAL_STATE } from "~/src/platform/local-server"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { shouldPrerender } from "~/src/lib/prerender"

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
  if (!existsSync(file)) {
    return false
  }

  const { bindings } = analyzeModule({ file, source: readFileSync(file, "utf8") })

  return bindings.some(
    (binding) =>
      binding.kind === BINDING_KIND.IMPORT &&
      binding.source === EFFECT_IMPORTS.name &&
      EFFECT_IMPORTS.importNames.some((name) => binding.path.includes(name)),
  )
}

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

    await expect(loadedPlugins(ENVIRONMENT.PRODUCTION)).resolves.toStrictEqual([
      "cloudflare",
      "fumadocs-mdx",
      "saasyland:fumadocs-bundled",
      "saasyland:blog-covers",
      "saasyland:content-indexes",
      "saasyland:changelog-pages",
      "saasyland:dev-warmup",
      "saasyland:dev-site-icons",
      "tailwind-sources",
      "tailwindcss",
      "tanstack-start",
      "react",
      "saasyland:zod-config-chunk",
      "saasyland:worker-locale-messages",
      "saasyland:precompiled-messages",
      "saasyland:deployed-worker",
      "saasyland:polar-sdk-optional-peers",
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

  it("loads SonarSource's plugin through the adapter that refuses to run when src/platform/lint/sonar.ts drifts from its recommended set", () => {
    expect(lint.jsPlugins).toContain("./src/platform/lint/sonar-plugin.ts")
  })

  it("turns on each recommended Sonar rule that runs without types, and each type-aware one that still checks what it can see", () => {
    const sonarRules = Object.entries(lint.rules).filter(([rule]) => rule.startsWith(`${SONAR_PLUGIN}/`))

    expect(sonarRules).toStrictEqual(SONAR_LINTED_RULES.map((rule) => [`${SONAR_PLUGIN}/${rule}`, "error"]))
  })

  it("turns on as an error each oxlint rule that stands in for a type-aware Sonar rule", () => {
    expect(SONAR_STAND_IN_RULES.filter((rule) => !severitySchema.safeParse(lint.rules[rule]).success)).toStrictEqual([])
    expect(lint.rules["typescript/require-array-sort-compare"]).toStrictEqual(["error", { ignoreStringArrays: false }])
    expect(lint.rules["typescript/strict-boolean-expressions"]).toStrictEqual(["error", { allowNumber: false, allowString: false }])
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

const tailwindFormatSchema = zod.object({ sortTailwindcss: zod.object({ stylesheet: zod.string() }) })

describe("the Tailwind classes", () => {
  it("lints them against the stylesheet the formatter sorts them with", () => {
    const { fmt } = zod.object({ fmt: tailwindFormatSchema }).parse(viteConfig({ command: "build", mode: ENVIRONMENT.TEST }))

    expect(fmt.sortTailwindcss.stylesheet).toBe(TAILWIND_STYLESHEET)
  })
})

const settingSchema = zod.union([zod.string(), zod.array(zod.unknown())])

const lintRulesSchema = zod.record(zod.string(), settingSchema)

const lintOverrideSchema = zod.object({ files: zod.array(zod.string()), rules: lintRulesSchema.optional() })

const lintExceptionsSchema = zod.object({
  lint: zod.object({ categories: lintRulesSchema, overrides: zod.array(lintOverrideSchema), rules: lintRulesSchema }),
})

const FILES_SEPARATOR = "\n"

const OXLINT_CATEGORIES = ["correctness", "nursery", "pedantic", "perf", "restriction", "style", "suspicious"]

const scopeOf = (files: readonly string[]): LintScope | readonly string[] =>
  Object.values(LINT_SCOPE).find(
    (scope) => scope !== LINT_SCOPE.ALL && LINT_SCOPE_FILES[scope].join(FILES_SEPARATOR) === files.join(FILES_SEPARATOR),
  ) ?? files

const settingOf = ({ options }: LintException): unknown => (options ? ["error", ...options] : "off")

describe("the lint exceptions", () => {
  const { lint } = lintExceptionsSchema.parse(viteConfig({ command: "build", mode: ENVIRONMENT.TEST }))
  const settings = [
    ...Object.entries(lint.rules).map(([rule, setting]) => ({ rule, scope: LINT_SCOPE.ALL, setting })),
    ...lint.overrides.flatMap(({ files, rules = {} }) =>
      Object.entries(rules).map(([rule, setting]) => ({ rule, scope: scopeOf(files), setting })),
    ),
  ]

  it("turns every oxlint category on as an error", () => {
    expect(lint.categories).toStrictEqual(Object.fromEntries(OXLINT_CATEGORIES.map((category) => [category, "error"])))
  })

  it("turns a rule off or gives it options only through src/platform/lint/exceptions.ts", () => {
    const listed = settings.filter(({ setting }) => setting !== "error")
    const expected = LINT_EXCEPTIONS.map((exception) => ({ rule: exception.rule, scope: exception.scope, setting: settingOf(exception) }))

    expect(listed).toStrictEqual(expect.arrayContaining(expected))
    expect(expected).toStrictEqual(expect.arrayContaining(listed))
  })

  it("lists in EFFECT_SYSTEMS only a file that still imports an effect, so a removed hook leaves no system behind", () => {
    expect(
      Object.keys(EFFECT_SYSTEMS)
        .filter((file) => !importsEffect(file))
        .map((file) => `remove ${file} from EFFECT_SYSTEMS`),
    ).toStrictEqual([])
  })

  it("lists each rule once in each scope", () => {
    const keys = LINT_EXCEPTIONS.map(({ rule, scope }) => JSON.stringify({ rule, scope }))

    expect(new Set(keys).size).toBe(keys.length)
  })
})
