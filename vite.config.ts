import { resolve } from "node:path"
import { type PluginOption, type UserConfig, defineConfig, lazyPlugins, loadEnv } from "vite-plus"

import { FORMAT_OPTIONS } from "./src/data/format.ts"
import { LOCAL_SERVER, LOCAL_STATE } from "./src/data/local-server.ts"
import { SONAR_LINTED_RULES, SONAR_PLUGIN, SONAR_STAND_IN_RULES } from "./src/data/sonar.ts"
import { BUILD_FILES_DIRECTORY } from "./src/data/static-files.ts"
import { fumadocsVitePlugins } from "./src/integrations/fumadocs/fumadocs.vite.ts"
import { polarVitePlugins } from "./src/integrations/polar/polar.vite.ts"
import { i18nVitePlugins } from "./src/integrations/use-intl/i18n.vite.ts"
import { zodVitePlugins } from "./src/integrations/zod/zod.vite.ts"
import { shouldPrerender } from "./src/lib/prerender.ts"
import { isWorkspaceRoute } from "./src/lib/workspace-routes.ts"
import { ENVIRONMENT } from "./src/modules/_core/constants/api.ts"

const projectRoot = import.meta.dirname

interface VitePlugins {
  readonly load: (mode: string) => Promise<readonly PluginOption[]>
  readonly vitest: boolean
}

const SERVER_ONLY_PACKAGES = [/^drizzle-orm(?:\/|$)/u]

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
      const { contentIndexes } = await import("./scripts/content-indexes.ts")

      return [contentIndexes()]
    },
    vitest: true,
  },
  {
    load: async () => {
      const { changelogPages } = await import("./scripts/changelog-pages.ts")

      return [changelogPages()]
    },
    vitest: false,
  },
  {
    load: async () => {
      const { devWarmup } = await import("./scripts/dev-warmup.ts")
      return [devWarmup()]
    },
    vitest: false,
  },
  {
    load: async () => {
      const { devSiteIcons } = await import("./scripts/dev-site-icons.ts")
      return [devSiteIcons()]
    },
    vitest: false,
  },
  {
    load: async () => {
      const { repositoryFacts } = await import("./scripts/repository-facts.ts")

      return [repositoryFacts()]
    },
    vitest: true,
  },
  {
    load: async () => {
      const [{ default: tailwindcss }, { unusedPrimitivesPlugin }] = await Promise.all([
        import("@tailwindcss/vite"),
        import("./scripts/unused-primitives.ts"),
      ])

      return [unusedPrimitivesPlugin(), tailwindcss()]
    },
    vitest: false,
  },
  {
    load: async () => {
      const { tanstackStart } = await import("@tanstack/react-start/plugin/vite")

      return [
        tanstackStart({
          importProtection: { client: { specifiers: SERVER_ONLY_PACKAGES } },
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
      const { deployedWorker } = await import("./scripts/deployed-worker.ts")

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

const SONAR_SEVERITY = "error"

const sonarRules = Object.fromEntries([
  ...SONAR_STAND_IN_RULES.map((rule): [string, string] => [rule, SONAR_SEVERITY]),
  ...SONAR_LINTED_RULES.map((rule): [string, string] => [`${SONAR_PLUGIN}/${rule}`, SONAR_SEVERITY]),
])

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
  "e2e",
  "node_modules",
  "playwright-report",
  "playwright/.cache",
  "src/integrations/**/*.d.json.ts",
  "src/integrations/**/migrations/**",
  "src/routeTree.gen.ts",
  "test-results",
]

const tooling = {
  fmt: {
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
  },
  lint: {
    categories: {
      correctness: "error",
      nursery: "error",
      pedantic: "error",
      perf: "error",
      style: "error",
      suspicious: "error",
    },
    env: { browser: true, es2024: true, node: true, worker: true },
    globals: { HTMLRewriter: "readonly", caches: "readonly" },
    ignorePatterns,
    jsPlugins: [
      "./scripts/admin-data-lint-plugin.ts",
      "./scripts/code-style-lint-plugin.ts",
      "./scripts/hydration-lint-plugin.ts",
      "./scripts/performance-lint-plugin.ts",
      "./scripts/radius-lint-plugin.ts",
      "./scripts/sonar-lint-plugin.ts",
      "./scripts/type-lint-plugin.ts",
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
          "type/mono-for-code": "error",
          "type/no-off-scale": "error",
        },
      },
      {
        files: ["src/presentation/social-card.tsx"],
        rules: { "type/no-off-scale": "off" },
      },
      {
        files: ["src/data/admin*.ts", "src/presentation/components/custom/admin/**", "src/routes/admin*.tsx"],
        rules: { "admin-data/no-literal-data": "error" },
      },
      {
        files: ["src/**/*.test.{ts,tsx}", "src/**/__test__/**", "src/platform/testing/**"],
        plugins: ["vitest"],
        rules: {
          "admin-data/no-literal-data": "off",
          "hydration/no-clock-or-locale-in-render": "off",
          "no-await-in-loop": "off",
          "no-magic-numbers": "off",
          "performance/no-inert": "off",
          "performance/starting-end-value": "off",
          "performance/transition-names-property": "off",
          "radius/no-off-scale": "off",
          "type/mono-for-code": "off",
          "type/no-off-scale": "off",
          "unicorn/no-null": "off",
          "vitest/consistent-test-it": ["error", { fn: "it", withinDescribe: "it" }],
          "vitest/expect-expect": ["error", { assertFunctionNames: ["expect", "expect*", "assert", "assertType"] }],
          "vitest/max-expects": "off",
          "vitest/no-conditional-in-test": "off",
          "vitest/no-hooks": "off",
          "vitest/no-importing-vitest-globals": "off",
          "vitest/no-large-snapshots": "off",
          "vitest/no-standalone-expect": ["error", { additionalTestBlockFunctions: ["afterEach"] }],
          "vitest/padding-around-after-all-blocks": "off",
          "vitest/padding-around-after-each-blocks": "off",
          "vitest/padding-around-all": "off",
          "vitest/padding-around-before-all-blocks": "off",
          "vitest/padding-around-before-each-blocks": "off",
          "vitest/padding-around-describe-blocks": "off",
          "vitest/padding-around-expect-groups": "off",
          "vitest/padding-around-test-blocks": "off",
          "vitest/prefer-called-times": "off",
          "vitest/prefer-describe-function-title": "off",
          "vitest/prefer-expect-assertions": "off",
          "vitest/prefer-expect-resolves": "off",
          "vitest/prefer-import-in-mock": "off",
          "vitest/prefer-lowercase-title": ["error", { ignore: ["describe"] }],
          "vitest/prefer-mock-promise-shorthand": "off",
          "vitest/prefer-mock-return-shorthand": "off",
          "vitest/prefer-strict-equal": "off",
          "vitest/prefer-to-be-falsy": "off",
          "vitest/prefer-to-be-truthy": "off",
          "vitest/require-hook": "off",
          "vitest/require-mock-type-parameters": "off",
          "vitest/require-top-level-describe": "off",
          "vitest/valid-expect": ["error", { maxArgs: 2 }],
          "vitest/valid-title": ["error", { allowArguments: true, ignoreTypeOfDescribeName: true }],
        },
      },
      {
        files: ["src/presentation/**", "src/hooks/**"],
        rules: { "typescript/consistent-return": "off" },
      },
      {
        files: ["src/platform/testing/mocks/**"],
        rules: { "require-await": "off", "typescript/require-await": "off" },
      },
      {
        files: ["src/routes/**"],
        rules: { "code-style/route-option-order": "error", "sort-keys": "off" },
      },
      {
        files: ["src/integrations/tanstack-table/table.features.ts"],
        rules: { "sort-keys": "off" },
      },
    ],
    plugins: ["unicorn", "typescript", "oxc", "react", "jsx-a11y", "import", "promise"],
    rules: {
      ...sonarRules,
      "capitalized-comments": "off",
      "code-style/no-comments": "error",
      "code-style/no-multiline-ternary": "error",
      "code-style/no-undefined-branch": "error",
      "code-style/no-undefined-fallback": "error",
      "code-style/zod-namespace-import": "error",
      "id-length": ["error", { exceptions: ["_", "m", "t"], properties: "never" }],
      "import/consistent-type-specifier-style": "off",
      "import/exports-last": "off",
      "import/group-exports": "off",
      "import/max-dependencies": "off",
      "import/no-named-export": "off",
      "import/no-namespace": "off",
      "import/no-nodejs-modules": "off",
      "import/no-unassigned-import": [
        "error",
        { allow: ["@tanstack/react-start/server-only", "**/*.css", "~/src/integrations/zod/zod.config"] },
      ],
      "import/prefer-default-export": "off",
      "jsx-a11y/control-has-associated-label": [
        "error",
        { ignoreElements: ["audio", "canvas", "embed", "input", "td", "textarea", "tr", "video"] },
      ],
      "jsx-a11y/no-autofocus": "off",
      "jsx-a11y/no-noninteractive-element-interactions": [
        "error",
        {
          alert: ["onKeyUp", "onKeyDown", "onKeyPress"],
          body: ["onError", "onLoad"],
          dialog: ["onKeyUp", "onKeyDown", "onKeyPress"],
          handlers: ["onClick", "onError", "onLoad", "onMouseDown", "onMouseUp", "onKeyPress", "onKeyDown", "onKeyUp"],
          iframe: ["onError", "onLoad"],
          img: ["onError", "onLoad"],
        },
      ],
      "jsx-a11y/prefer-tag-over-role": "off",
      "max-lines": ["error", { max: 800 }],
      "max-lines-per-function": ["error", { max: 150 }],
      "max-statements": ["error", { max: 20 }],
      "new-cap": ["error", { properties: false }],
      "no-inline-comments": "off",
      "no-magic-numbers": ["error", { ignore: [0, 1], ignoreArrayIndexes: true, ignoreDefaultValues: true, ignoreTypeIndexes: true }],
      "no-ternary": "off",
      "no-underscore-dangle": ["error", { allow: ["_splat", "__executeServer"] }],
      "no-warning-comments": "off",
      "one-var": ["error", "never"],
      "promise/avoid-new": "off",
      "promise/prefer-await-to-callbacks": "off",
      "promise/prefer-await-to-then": "off",
      "react/function-component-definition": ["error", { namedComponents: "arrow-function", unnamedComponents: "arrow-function" }],
      "react/hook-use-state": "off",
      "react/jsx-handler-names": "off",
      "react/jsx-max-depth": "off",
      "react/jsx-props-no-spreading": "off",
      "react/no-array-index-key": "off",
      "react/no-unstable-nested-components": ["error", { allowAsProps: true }],
      "react/react-in-jsx-scope": "off",
      "sort-imports": ["error", { ignoreDeclarationSort: true }],
      "typescript/ban-ts-comment": ["error", { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true }],
      "typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "typescript/no-explicit-any": "error",
      "typescript/only-throw-error": [
        "error",
        {
          allow: [
            { from: "package", name: "NotFoundError", package: "@tanstack/router-core" },
            { from: "package", name: "Redirect", package: "@tanstack/router-core" },
          ],
        },
      ],
      "typescript/prefer-readonly-parameter-types": "off",
      "typescript/require-array-sort-compare": ["error", { ignoreStringArrays: false }],
      "typescript/strict-boolean-expressions": ["error", { allowNumber: false }],
      "unicorn/no-useless-undefined": ["error", { checkArguments: false }],
    },
  },
} satisfies Pick<UserConfig, "fmt" | "lint">

export default defineConfig(({ mode }) => ({
  ...tooling,
  build: { assetsDir: BUILD_FILES_DIRECTORY, modulePreload: false },
  environments: { ssr: { build: { sourcemap: false } } },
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
