import { resolve } from "node:path"
import { type PluginOption, type UserConfig, defineConfig, lazyPlugins, loadEnv } from "vite-plus"

import { fumadocsVitePlugins } from "./src/integrations/fumadocs/fumadocs.vite.ts"
import { tailwindcssVitePlugins } from "./src/integrations/tailwindcss/tailwindcss.vite.ts"
import { i18nVitePlugins } from "./src/integrations/use-intl/i18n.vite.ts"
import { zodVitePlugins } from "./src/integrations/zod/zod.vite.ts"
import { shouldPrerender } from "./src/lib/prerender.ts"
import { isWorkspaceRoute } from "./src/lib/workspace-routes.ts"
import { ENVIRONMENT } from "./src/modules/_core/constants/api.ts"
import { FORMAT_OPTIONS } from "./src/modules/_core/constants/format.ts"
import { EFFECT_IMPORTS } from "./src/platform/lint/effect-systems.ts"
import { SONAR_RULE_SETTINGS } from "./src/platform/lint/sonar.ts"
import { LOCAL_SERVER, LOCAL_STATE } from "./src/platform/local-server.ts"
import { PROGRAM_FOLDERS } from "./src/platform/programs.ts"
import { BUILD_FILES_DIRECTORY } from "./src/platform/static-files.ts"

const projectRoot = import.meta.dirname

interface VitePlugins {
  readonly load: (mode: string) => PluginOption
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
                  return [["loader", "component", "pendingComponent"], ["errorComponent"], ["notFoundComponent"]]
                }

                return [["component", "pendingComponent"], ["loader"], ["errorComponent"], ["notFoundComponent"]]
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
  { load: i18nVitePlugins, vitest: true },
  {
    load: async () => {
      const { deployedWorker } = await import("./src/platform/deployed-worker.vite.ts")

      return [deployedWorker()]
    },

    vitest: false,
  },
]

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
  ignorePatterns,
  semi: false,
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
        elementNamePattern: ["~/src/data", "~/src/data/**"],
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
      "lib",
      "branding",
      "components-shadcn",
      "components-custom",
      "components-other",
      "styles",
      ["internal", "parent", "sibling", "index"],
      "unknown",
    ],
    sortSideEffects: true,
  },
  sortPackageJson: { sortScripts: true },
  sortTailwindcss: {
    attributes: ["className", "classList"],
    functions: ["clsx", "cn", "cva", "tw"],
    stylesheet: "./src/presentation/styles/globals.css",
  },
  tabWidth: 2,
} satisfies UserConfig["fmt"]

const FORWARD_REF_IMPORT = {
  importNames: ["forwardRef"],
  message: "React 19 passes ref to a component as a prop, so take ref from the props instead of wrapping the component in forwardRef.",
  name: "react",
}

const TEST_FILES = ["src/**/*.test.{ts,tsx}", "src/**/__test__/**", "src/platform/testing/**"]

const PROGRAM_FILES = PROGRAM_FOLDERS.map((folder) => `${folder}/**`)

const NODE_FILES = [
  ...PROGRAM_FILES,
  ...TEST_FILES,
  "*.config.ts",
  "e2e/**",
  "src/**/*.vite.ts",
  "src/integrations/{fumadocs/fumadocs.changelog,fumadocs/fumadocs.indexes,tailwindcss/tailwindcss.compile,takumi/takumi.fonts}.ts",
  "src/lib/{changelog,docs-markdown,page-dates,release}.ts",
  "src/platform/**",
]

const RELATIVE_IMPORT_FILES = [
  "src/**/*.vite.ts",
  "src/integrations/{fumadocs/fumadocs.changelog,fumadocs/fumadocs.schema,github/github.constants}.ts",
  "src/lib/{changelog,changelog-page,prerender,workspace-routes}.ts",
  "src/modules/_core/constants/api.ts",
  "src/platform/executables.ts",
]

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
  env: { browser: true, node: true, worker: true },
  globals: { HTMLRewriter: "readonly" },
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
      files: ["src/**/__test__/**"],
      rules: { "code-style/asserts-in-tests": "error" },
    },
    {
      files: TEST_FILES,
      plugins: ["vitest"],
      rules: {
        "admin-data/no-literal-data": "off",
        "code-style/effect-external-system": "off",
        "hydration/no-clock-or-locale-in-render": "off",
        "new-cap": ["error", { capIsNewExceptions: ["GET", "POST"] }],
        "no-await-in-loop": "off",
        "no-magic-numbers": "off",
        "no-plusplus": ["error", { allowForLoopAfterthoughts: true }],
        "no-restricted-imports": ["error", { paths: [FORWARD_REF_IMPORT] }],
        "react/jsx-no-literals": "off",
        "react/no-multi-comp": "off",
        "unicorn/no-document-cookie": "off",
        "unicorn/no-null": "off",
        "vitest/consistent-test-it": ["error", { fn: "it", withinDescribe: "it" }],
        "vitest/expect-expect": ["error", { assertFunctionNames: ["expect", "expect*", "assert", "assertType"] }],
        "vitest/max-expects": "off",
        "vitest/no-hooks": "off",
        "vitest/no-importing-vitest-globals": "off",
        "vitest/no-large-snapshots": ["error", { inlineMaxSize: 125 }],
        "vitest/no-standalone-expect": ["error", { additionalTestBlockFunctions: ["afterEach"] }],
        "vitest/prefer-called-times": "off",
        "vitest/prefer-describe-function-title": "off",
        "vitest/prefer-expect-assertions": "off",
        "vitest/prefer-lowercase-title": ["error", { ignore: ["describe"] }],
        "vitest/prefer-mock-promise-shorthand": "off",
        "vitest/prefer-mock-return-shorthand": "off",
        "vitest/prefer-to-be-falsy": "off",
        "vitest/prefer-to-be-truthy": "off",
        "vitest/require-hook": "off",
        "vitest/require-test-timeout": "off",
        "vitest/require-top-level-describe": "off",
        "vitest/valid-expect": ["error", { maxArgs: 2 }],
        "vitest/valid-title": ["error", { allowArguments: true, ignoreTypeOfDescribeName: true }],
      },
    },
    {
      files: ["e2e/**"],
      rules: {
        "max-lines": ["error", { max: 1450 }],
        "max-lines-per-function": ["error", { max: 850 }],
        "max-statements": ["error", { max: 75 }],
        "no-await-in-loop": "off",
        "no-empty-pattern": "off",
        "no-magic-numbers": "off",
        "unicorn/consistent-function-scoping": "off",
        "unicorn/no-null": "off",
        "unicorn/prefer-dom-node-text-content": "off",
        "unicorn/prefer-number-coercion": "off",
      },
    },
    {
      files: NODE_FILES,
      rules: {
        "import/no-nodejs-modules": "off",
        "node/no-process-env": "off",
        "node/no-top-level-await": "off",
      },
    },
    {
      files: [
        "src/platform/{app-response,deployment,hosts,immutable-files,missing-file-recovery,page-leaving,static-files}.ts",
        "src/platform/worker/**",
      ],
      rules: {
        "import/no-nodejs-modules": "error",
        "node/no-process-env": "error",
        "node/no-top-level-await": "error",
      },
    },
    {
      files: [...PROGRAM_FILES, "e2e/**", "src/lib/logger.ts", "src/platform/docs-checks.ts", "src/platform/testing/worker.ts"],
      rules: {
        "no-console": "off",
      },
    },
    {
      files: [
        "*.config.ts",
        "e2e/{global-setup,playwright.config}.ts",
        "src/integrations/*/*.config.ts",
        "src/platform/lint/*-plugin.ts",
        "src/platform/testing/worker.ts",
        "src/presentation/theme/cn.config.ts",
        "src/server.ts",
      ],
      rules: {
        "import/no-default-export": "off",
      },
    },
    {
      files: RELATIVE_IMPORT_FILES,
      rules: {
        "import/no-relative-parent-imports": "off",
      },
    },
    {
      files: ["src/{hooks,presentation}/**"],
      rules: {
        "typescript/consistent-return": "off",
      },
    },
    {
      files: ["src/hooks/**"],
      rules: {
        "no-restricted-imports": ["error", { paths: [FORWARD_REF_IMPORT] }],
      },
    },
    {
      files: ["src/routes/*.{ts,tsx}", "src/integrations/tanstack-table/table.features.ts"],
      rules: {
        "sort-keys": "off",
      },
    },
    {
      files: ["src/presentation/components/shadcn/**"],
      rules: {
        "react/no-multi-comp": "off",
      },
    },
    {
      files: ["src/presentation/emails/**"],
      rules: {
        "code-style/no-pass-through-props": "off",
      },
    },
    {
      files: ["src/lib/__test__/cn.test.ts", "src/platform/lint/**", "src/presentation/components/custom/social-cards/*-card*.tsx"],
      rules: {
        "performance/starting-end-value": "off",
        "performance/transition-names-property": "off",
        "radius/no-off-scale": "off",
        "type/mono-for-code": "off",
        "type/no-off-scale": "off",
      },
    },
    {
      files: ["src/lib/{data-grid-preferences,regional-pricing}.ts", "src/presentation/components/shadcn/sidebar.tsx"],
      rules: {
        "unicorn/no-document-cookie": "off",
      },
    },
    {
      files: [
        "src/lib/renderable-node.ts",
        "src/presentation/components/custom/pricing/regional-copy.tsx",
        "src/presentation/components/shadcn/tooltip.tsx",
      ],
      rules: {
        "react/no-react-children": "off",
      },
    },
    {
      files: ["src/lib/result.ts"],
      rules: {
        "code-style/errors-as-results": "off",
      },
    },
    {
      files: ["src/modules/license/license.api.ts"],
      rules: {
        "import/no-nodejs-modules": "off",
      },
    },
    {
      files: ["src/platform/deployed-worker.vite.ts"],
      rules: {
        "typescript/no-dynamic-delete": "off",
      },
    },
    {
      files: ["src/platform/testing/mocks/cloudflare.ts"],
      rules: {
        "code-style/named-arguments": "off",
      },
    },
    {
      files: ["src/presentation/components/custom/structured-data.tsx"],
      rules: {
        "react/no-danger": "off",
      },
    },
  ],
  plugins: ["unicorn", "typescript", "oxc", "react", "jsx-a11y", "import", "promise", "node"],
  rules: {
    ...SONAR_RULE_SETTINGS,
    "code-style/always-a-promise": "error",
    "code-style/effect-external-system": "error",
    "code-style/errors-as-results": "error",
    "code-style/named-arguments": "error",
    "code-style/no-comments": "error",
    "code-style/no-multiline-ternary": "error",
    "code-style/no-pass-through-props": "error",
    "code-style/no-switch": "error",
    "code-style/no-undefined-branch": "error",
    "code-style/no-undefined-fallback": "error",
    "code-style/positive-first": "error",
    "code-style/statement-spacing": "error",
    "code-style/zod-namespace-import": "error",
    "id-length": ["error", { exceptions: ["_", "m", "t"], properties: "never" }],
    "import/consistent-type-specifier-style": ["error", "prefer-top-level-if-only-type-imports"],
    "import/exports-last": "off",
    "import/group-exports": "off",
    "import/max-dependencies": "off",
    "import/no-named-export": "off",
    "import/no-namespace": [
      "error",
      {
        ignore: [
          "zod",
          "motion/react-m",
          "~/src/integrations/drizzle-orm/drizzle.schemas",
          "@testing-library/jest-dom/matchers",
          "@saasyland/stack",
          "@saasyland/stack/api",
          "@saasyland/stack/cli",
          "./fumadocs.indexes.ts",
        ],
      },
    ],
    "import/no-unassigned-import": [
      "error",
      { allow: ["@tanstack/react-start/server-only", "**/*.css", "~/src/integrations/zod/zod.config"] },
    ],
    "import/prefer-default-export": "off",
    "jsx-a11y/control-has-associated-label": ["error", { depth: 3, ignoreElements: ["input", "td"] }],
    "jsx-a11y/no-autofocus": ["error", { ignoreNonDOM: true }],
    "max-lines": ["error", { max: 800 }],
    "max-lines-per-function": ["error", { max: 150 }],
    "max-statements": ["error", { max: 20 }],
    "no-magic-numbers": ["error", { ignore: [0, 1] }],
    "no-restricted-imports": ["error", { paths: [EFFECT_IMPORTS, FORWARD_REF_IMPORT] }],
    "no-ternary": "off",
    "no-undefined": "off",
    "no-underscore-dangle": ["error", { allow: ["_splat", "__executeServer"] }],
    "no-use-before-define": ["error", { classes: false, functions: false, variables: false }],
    "no-void": ["error", { allowAsStatement: true }],
    "node/callback-return": "off",
    "node/no-sync": "off",
    "one-var": ["error", "never"],
    "oxc/no-async-await": "off",
    "oxc/no-optional-chaining": "off",
    "oxc/no-rest-spread-properties": "off",
    "promise/prefer-await-to-callbacks": "off",
    "promise/prefer-await-to-then": "off",
    "react/forbid-component-props": "off",
    "react/function-component-definition": ["error", { namedComponents: "arrow-function", unnamedComponents: "arrow-function" }],
    "react/jsx-filename-extension": ["error", { extensions: [".tsx"] }],
    "react/jsx-max-depth": ["error", { max: 6 }],
    "react/jsx-no-literals": ["error", { allowedStrings: ["$", "(", ")", "/", "×", "·", "←", "→", "✓"] }],
    "react/jsx-props-no-spreading": "off",
    "react/only-export-components": "off",
    "react/react-in-jsx-scope": "off",
    "require-await": "off",
    "sort-imports": ["error", { ignoreDeclarationSort: true }],
    "typescript/ban-ts-comment": ["error", { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true }],
    "typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
    "typescript/explicit-function-return-type": "off",
    "typescript/explicit-module-boundary-types": "off",
    "typescript/no-explicit-any": "error",
    // Upstream: https://github.com/oxc-project/oxc/issues/19541
    "typescript/no-invalid-void-type": "off",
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
    "typescript/promise-function-async": "off",
    "typescript/require-array-sort-compare": ["error", { ignoreStringArrays: false }],
    "typescript/strict-boolean-expressions": ["error", { allowNumber: false, allowString: false }],
    "unicorn/import-style": ["error", { styles: { "node:path": { named: true } } }],
    "unicorn/no-useless-undefined": ["error", { checkArguments: false }],
  },
} satisfies UserConfig["lint"]

export default defineConfig(({ mode }) => ({
  build: { assetsDir: BUILD_FILES_DIRECTORY, modulePreload: false },
  environments: { ssr: { build: { sourcemap: false } } },
  fmt,
  lint,
  plugins: lazyPlugins(() => VITE_PLUGINS.filter(({ vitest }) => vitest || process.env["VITEST"] !== "true").map(({ load }) => load(mode))),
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
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "./coverage",
      thresholds: {
        branches: 100,
        functions: 100,
        lines: 100,
        statements: 100,
      },
    },
    env: loadEnv("test", projectRoot, ""),
    expect: { requireAssertions: true },
    globals: true,
    pool: "threads",
    projects: [
      {
        extends: true,
        test: {
          exclude: ["src/**/*.component.test.{ts,tsx}", "src/**/*.integration.test.{ts,tsx}"],
          include: ["src/**/*.{test,spec}.{ts,tsx}", "src/**/__test__/**/*.{test,spec}.{ts,tsx}"],
          name: "node",
        },
      },
      {
        extends: true,
        test: {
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
        inline: ["better-auth", "use-intl"],
      },
    },
    setupFiles: ["src/platform/testing/setup.ts"],
  },
}))
