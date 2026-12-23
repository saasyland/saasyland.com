import { resolve } from "node:path"
import { type PluginOption, type UserConfig, defineConfig, lazyPlugins, loadEnv } from "vite-plus"

import { fumadocsVitePlugins } from "./src/integrations/fumadocs/fumadocs.vite.ts"
import { polarVitePlugins } from "./src/integrations/polar/polar.vite.ts"
import { tailwindcssVitePlugins } from "./src/integrations/tailwindcss/tailwindcss.vite.ts"
import { i18nVitePlugins } from "./src/integrations/use-intl/i18n.vite.ts"
import { zodVitePlugins } from "./src/integrations/zod/zod.vite.ts"
import { shouldPrerender } from "./src/lib/prerender.ts"
import { isWorkspaceRoute } from "./src/lib/workspace-routes.ts"
import { ENVIRONMENT } from "./src/modules/_core/constants/api.ts"
import { FORMAT_OPTIONS } from "./src/modules/_core/constants/format.ts"
import { LINT_EXCEPTION_OVERRIDES, lintExceptionsIn } from "./src/platform/lint/exceptions.ts"
import { LINT_SCOPE, LINT_SCOPE_FILES } from "./src/platform/lint/scopes.ts"
import { SONAR_RULE_SETTINGS } from "./src/platform/lint/sonar.ts"
import { LOCAL_SERVER, LOCAL_STATE } from "./src/platform/local-server.ts"
import { BUILD_FILES_DIRECTORY } from "./src/platform/static-files.ts"

const projectRoot = import.meta.dirname

interface VitePlugins {
  readonly load: (mode: string) => Promise<readonly PluginOption[]>
  readonly vitest: boolean
}

export const VITE_PLUGINS: readonly VitePlugins[] = [
  {
    load: async (mode) => {
      const { cloudflare } = await import("@cloudflare/vite-plugin")

      return [
        cloudflare({
          inspectorPort: false,
          persistState: mode === ENVIRONMENT.TEST ? { path: LOCAL_STATE.TEST } : true,
          remoteBindings: false,
        }),
      ]
    },

    vitest: false,
  },
  { load: fumadocsVitePlugins, vitest: false },
  {
    load: async () => {
      const { contentIndexes } = await import("./src/integrations/fumadocs/fumadocs.indexes.vite.ts")

      return [contentIndexes()]
    },

    vitest: true,
  },
  {
    load: async () => {
      const { changelogPages } = await import("./src/integrations/fumadocs/fumadocs.changelog.vite.ts")

      return [changelogPages()]
    },

    vitest: false,
  },
  {
    load: async () => {
      const { devWarmup } = await import("./src/platform/dev-warmup.vite.ts")

      return [devWarmup()]
    },

    vitest: false,
  },
  {
    load: async () => {
      const { devSiteIcons } = await import("./src/platform/dev-site-icons.vite.ts")

      return [devSiteIcons()]
    },

    vitest: false,
  },
  { load: tailwindcssVitePlugins, vitest: false },
  {
    load: async () => {
      const { tanstackStart } = await import("@tanstack/react-start/plugin/vite")

      return [
        tanstackStart({
          importProtection: { client: { specifiers: [/^drizzle-orm(?:\/|$)/u] } },
          prerender: { autoStaticPathsDiscovery: true, crawlLinks: true, enabled: true, filter: shouldPrerender },
          router: {
            codeSplittingOptions: {
              splitBehavior: ({ routeId }) => {
                if (isWorkspaceRoute(routeId)) {
                  return [["loader", "component"], ["errorComponent"], ["notFoundComponent"]]
                }

                return [["component"], ["loader"], ["errorComponent"], ["notFoundComponent"]]
              },
            },
            routeFileIgnorePattern: "__test__",
            routeTreeFileHeader: [],
          },
        }),
      ]
    },

    vitest: false,
  },
  {
    load: async () => {
      const { default: viteReact } = await import("@vitejs/plugin-react")

      return [viteReact()]
    },

    vitest: true,
  },
  { load: zodVitePlugins, vitest: false },
  { load: i18nVitePlugins, vitest: false },
  {
    load: async () => {
      const { deployedWorker } = await import("./src/platform/deployed-worker.vite.ts")

      return [deployedWorker()]
    },

    vitest: false,
  },
  { load: polarVitePlugins, vitest: false },
]

const vitePlugins = async ({ mode, vitest }: { mode: string; vitest: boolean }): Promise<PluginOption[]> => {
  const plugins = await Promise.all(VITE_PLUGINS.filter((entry) => entry.vitest || !vitest).map((entry) => entry.load(mode)))

  return plugins.flat()
}

const ignorePatterns = [
  "**/*.d.ts",
  "**/*.tsbuildinfo",
  ".agents",
  "remotion",
  ".claude",
  ".cloudflare",
  ".source",
  ".tanstack",
  ".vscode",
  "blob-report",
  "coverage",
  "node_modules",
  "playwright-report",
  "playwright/.cache",
  "src/integrations/**/*.d.json.ts",
  "src/integrations/**/migrations/**",
  "src/routeTree.gen.ts",
  "test-results",
]

const fmt = {
  ...FORMAT_OPTIONS,
  arrowParens: "always",
  bracketSpacing: true,
  ignorePatterns,
  jsxSingleQuote: false,
  semi: false,
  singleQuote: false,
  sortImports: {
    customGroups: [
      {
        elementNamePattern: ["@tanstack/react-start/server-only"],
        groupName: "server-only",
      },
      {
        elementNamePattern: ["cloudflare:workers"],
        groupName: "cloudflare",
      },
      {
        elementNamePattern: ["~/src/presentation/components/shadcn/**"],
        groupName: "components-shadcn",
      },
      {
        elementNamePattern: ["~/src/presentation/components/custom/**"],
        groupName: "components-custom",
      },
      {
        elementNamePattern: ["~/src/presentation/components/**"],
        groupName: "components-other",
      },
      {
        elementNamePattern: ["~/src/presentation/branding/**"],
        groupName: "branding",
      },
      {
        elementNamePattern: [
          "~/src/constants",
          "~/src/constants/**",
          "~/src/data",
          "~/src/data/**",
          "~/src/presentation/theme",
          "~/src/presentation/theme/**",
        ],
        groupName: "constants",
      },
      {
        elementNamePattern: ["~/src/hooks/**"],
        groupName: "hooks",
      },
      {
        elementNamePattern: ["~/src/integrations/**"],
        groupName: "integrations",
      },
      {
        elementNamePattern: ["~/src/lib/**"],
        groupName: "lib",
      },
      {
        elementNamePattern: ["~/src/modules/**"],
        groupName: "modules",
      },
      {
        elementNamePattern: ["~/src/platform/**"],
        groupName: "platform",
      },
      {
        elementNamePattern: ["~/src/providers/**"],
        groupName: "providers",
      },
      {
        elementNamePattern: ["react", "react/**", "react-dom", "react-dom/**"],
        groupName: "react",
      },
      {
        elementNamePattern: ["~/src/routes/**"],
        groupName: "routes",
      },
      {
        elementNamePattern: ["~/src/presentation/styles/**"],
        groupName: "styles",
      },
      {
        elementNamePattern: ["~/src/types/**"],
        groupName: "types",
      },
    ],
    groups: [
      "server-only",
      "cloudflare",
      "react",
      ["builtin", "external"],
      "platform",
      "providers",
      "integrations",
      "modules",
      "routes",
      "hooks",
      "constants",
      "types",
      "lib",
      "branding",
      "components-shadcn",
      "components-custom",
      "components-other",
      "styles",
      ["internal", "parent", "sibling", "index"],
      "unknown",
    ],
    ignoreCase: true,
    newlinesBetween: true,
    sortSideEffects: true,
  },
  sortPackageJson: { sortScripts: true },
  sortTailwindcss: {
    attributes: ["className", "classList"],
    functions: ["clsx", "cn", "cva", "tw"],
    stylesheet: "./src/presentation/styles/globals.css",
  },
  tabWidth: 2,
  trailingComma: "all",
  useTabs: false,
} satisfies UserConfig["fmt"]

const lint = {
  categories: {
    correctness: "error",
    nursery: "error",
    pedantic: "error",
    perf: "error",
    restriction: "error",
    style: "error",
    suspicious: "error",
  },
  env: { browser: true, es2024: true, node: true, worker: true },
  globals: { HTMLRewriter: "readonly", caches: "readonly" },
  ignorePatterns,
  jsPlugins: [
    "./src/platform/lint/admin-data-plugin.ts",
    "./src/platform/lint/code-style-plugin.ts",
    "./src/platform/lint/hydration-plugin.ts",
    "./src/platform/lint/performance-plugin.ts",
    "./src/platform/lint/radius-plugin.ts",
    "./src/platform/lint/sonar-plugin.ts",
    "./src/platform/lint/tailwind-plugin.ts",
    "./src/platform/lint/type-plugin.ts",
  ],
  options: {
    respectEslintDisableDirectives: false,
    typeAware: true,
    typeCheck: true,
  },
  overrides: [
    {
      files: ["src/hooks/**", "src/presentation/**", "src/providers/**", "src/routes/*.tsx"],
      rules: { "hydration/no-clock-or-locale-in-render": "error" },
    },
    {
      files: ["src/**"],
      rules: {
        "performance/no-inert": "error",
        "performance/starting-end-value": "error",
        "performance/transition-names-property": "error",
        "radius/no-off-scale": "error",
        "tailwind/canonical-classes": "error",
        "tailwind/no-conflicting-classes": "error",
        "type/mono-for-code": "error",
        "type/no-off-scale": "error",
      },
    },
    {
      files: ["src/data/admin*.ts", "src/presentation/components/custom/admin/**", "src/routes/admin*.tsx"],
      rules: { "admin-data/no-literal-data": "error" },
    },
    {
      files: ["src/presentation/**"],
      rules: { "code-style/dom-only-refs": "error" },
    },
    {
      files: ["src/presentation/components/custom/**", "src/presentation/emails/**", "src/providers/**", "src/routes/**"],
      rules: { "code-style/no-hand-typed-dom-props": "error" },
    },
    {
      files: ["src/routes/**"],
      rules: { "code-style/route-option-order": "error" },
    },
    {
      excludeFiles: [...LINT_SCOPE_FILES[LINT_SCOPE.TOOL_ENTRIES]],
      files: [...LINT_SCOPE_FILES[LINT_SCOPE.TESTS], "src/**/__mocks__/**"],
      rules: { "code-style/static-test-imports": "error" },
    },
    ...LINT_EXCEPTION_OVERRIDES,
    { files: [...LINT_SCOPE_FILES[LINT_SCOPE.TESTS]], plugins: ["vitest"], rules: lintExceptionsIn(LINT_SCOPE.TESTS) },
  ],
  plugins: ["unicorn", "typescript", "oxc", "react", "jsx-a11y", "import", "promise", "node"],
  rules: {
    ...SONAR_RULE_SETTINGS,
    "code-style/effect-external-system": "error",
    "code-style/named-arguments": "error",
    "code-style/no-comments": "error",
    "code-style/no-multiline-ternary": "error",
    "code-style/no-pass-through-props": "error",
    "code-style/no-undefined-branch": "error",
    "code-style/no-undefined-fallback": "error",
    "code-style/statement-spacing": "error",
    "code-style/zod-namespace-import": "error",
    "typescript/no-explicit-any": "error",
    ...lintExceptionsIn(LINT_SCOPE.ALL),
  },
} satisfies UserConfig["lint"]

export default defineConfig(({ mode }) => ({
  build: { assetsDir: BUILD_FILES_DIRECTORY, modulePreload: false },
  environments: { ssr: { build: { sourcemap: false } } },
  fmt,
  lint,
  plugins: lazyPlugins(() => vitePlugins({ mode, vitest: process.env["VITEST"] === "true" })),
  preview: { host: LOCAL_SERVER.HOST, port: LOCAL_SERVER.PORT },
  resolve: { tsconfigPaths: true },
  server: { port: LOCAL_SERVER.PORT, strictPort: true, watch: { ignored: ["**/coverage/**"] } },
  staged: { "*": "vp check --fix" },
  test: {
    alias: [
      { find: "cloudflare:workers", replacement: resolve(projectRoot, "src/platform/testing/mocks/cloudflare.ts") },
      { find: "virtual:changelog-pages", replacement: resolve(projectRoot, "src/platform/testing/mocks/changelog-pages.ts") },
      {
        find: /^~\/src\/integrations\/fumadocs\/fumadocs\.collections$/u,
        replacement: resolve(projectRoot, "src/platform/testing/mocks/fumadocs-collections.ts"),
      },
      {
        find: /^@wrksz\/themes(?:\/client(?:\/extended-provider)?)?$/u,
        replacement: resolve(projectRoot, "src/platform/testing/mocks/wrksz-themes.ts"),
      },
    ],
    coverage: {
      clean: true,
      exclude: [
        "**/*.{test,spec}.{ts,tsx}",
        "**/__test__/**",
        "**/*.d.ts",
        "src/routeTree.gen.ts",
        "src/integrations/fumadocs/fumadocs.collections.ts",
        "src/presentation/components/shadcn/**",
        "src/integrations/use-intl/*.d.json.ts",
        "src/platform/testing/**",
      ],
      include: ["src/**/*.{ts,tsx}"],
      provider: "v8",
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "./coverage",
      thresholds: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
    deps: {
      interopDefault: true,
    },
    env: loadEnv("test", projectRoot, ""),
    environment: "node",
    exclude: ["node_modules/**", "build/**", "e2e/**", "src/integrations/drizzle-orm/migrations/**"],
    expect: { requireAssertions: true },
    globals: true,
    isolate: true,
    passWithNoTests: false,
    pool: "threads",
    projects: [
      {
        extends: true,
        test: {
          environment: "node",
          exclude: ["src/**/*.component.test.{ts,tsx}", "src/**/*.integration.test.{ts,tsx}"],
          include: ["src/**/*.{test,spec}.{ts,tsx}", "src/**/__test__/**/*.{test,spec}.{ts,tsx}"],
          name: "node",
        },
      },
      {
        extends: true,
        test: {
          environment: "node",
          hookTimeout: 20_000,
          include: ["src/**/*.integration.test.{ts,tsx}"],
          name: "integration",
          testTimeout: 20_000,
        },
      },
      {
        extends: true,
        test: {
          environment: "jsdom",
          include: ["src/**/*.component.test.{ts,tsx}"],
          name: "component",
        },
      },
    ],
    server: {
      deps: {
        inline: ["better-auth"],
      },
    },
    setupFiles: ["src/platform/testing/setup.ts"],
  },
}))
