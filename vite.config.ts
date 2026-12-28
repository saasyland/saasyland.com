import { resolve } from "node:path"
import { type UserConfig, defineConfig, lazyPlugins, loadEnv } from "vite-plus"

import { WORKERS } from "./src/integrations/cloudflare-workers/workers.constants.ts"
import { shouldPrerender } from "./src/integrations/cloudflare-workers/workers.prerender.ts"
import { fumadocsVitePlugins } from "./src/integrations/fumadocs/fumadocs.vite.ts"
import { SONARQUBE } from "./src/integrations/sonarqube/sonarqube.constants.ts"
import { tailwindcssVitePlugins } from "./src/integrations/tailwindcss/tailwindcss.vite.ts"
import { i18nVitePlugins } from "./src/integrations/use-intl/i18n.vite.ts"
import { ZOD } from "./src/integrations/zod/zod.constants.ts"
import { isWorkspaceRoute } from "./src/lib/account/workspace-routes.ts"
import { entryChunkOf } from "./src/lib/build/entry-chunk.vite.ts"
import { EFFECT_IMPORTS } from "./src/lib/lint/effect-systems.ts"
import { ENVIRONMENT } from "./src/modules/_core/constants/environment.ts"
import { FORMAT_OPTIONS } from "./src/modules/_core/constants/format-options.ts"
import { LOCAL_SERVER } from "./src/modules/_core/constants/local-server.ts"
import { STATIC_FILES } from "./src/modules/_core/constants/static-files.ts"

const projectRoot = import.meta.dirname

export const VITE_PLUGINS = [
  {
    load: async (mode: string) => {
      const { cloudflare } = await import("@cloudflare/vite-plugin")

      return [
        cloudflare({
          inspectorPort: false,
          persistState: mode === ENVIRONMENT.NAME.TEST ? { path: LOCAL_SERVER.STATE.TEST } : true,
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
      const { devWarmup } = await import("./src/lib/build/dev-warmup.vite.ts")

      return [devWarmup()]
    },

    vitest: false,
  },
  {
    load: async () => {
      const { devSiteIcons } = await import("./src/lib/build/dev-site-icons.vite.ts")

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
      const react = await import("@vitejs/plugin-react")

      return [react.default()]
    },

    vitest: true,
  },
  { load: i18nVitePlugins, vitest: true },
  {
    load: async () => {
      const { deployedWorker } = await import("./src/lib/build/deployed-worker.vite.ts")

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
      "providers",
      "integrations",
      "modules",
      "routes",
      "hooks",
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

const TEST_FILES = ["src/**/*.test.{ts,tsx}", "src/**/__test__/**", "src/lib/testing/**"]

const COMMAND_FILES = ["scripts/**", "src/lib/{agent-hooks,build,checks,ci,git-hooks}/**"]

const NODE_FILES = [
  ...COMMAND_FILES,
  ...TEST_FILES,
  "*.config.ts",
  "e2e/**",
  "src/**/*.vite.ts",
  "src/integrations/{drizzle-orm/drizzle.migrations,fumadocs/fumadocs.changelog,fumadocs/fumadocs.indexes,tailwindcss/tailwindcss.compile,takumi/takumi.fonts}.ts",
  "src/integrations/tailwindcss/tailwindcss.{design,lint-plugin}.ts",
  "src/lib/{dependencies,deploy,features,lint,local,programs,readme,testing,translations}/**",
  "src/modules/video/video.pipeline.ts",
]

const RELATIVE_IMPORT_FILES = [
  "src/**/*.vite.ts",
  "src/integrations/{cloudflare-analytics-engine/analytics-engine.constants,fumadocs/fumadocs.changelog,fumadocs/fumadocs.changelog-page,fumadocs/fumadocs.constants,fumadocs/fumadocs.zod,github/github.constants,sonarqube/sonarqube.constants,tailwindcss/tailwindcss.lint-plugin,use-intl/i18n.constants}.ts",
  "src/integrations/cloudflare-workers/workers.{constants,prerender}.ts",
  "src/lib/{account/workspace-routes,build/changelog,programs/executables}.ts",
  "src/modules/_core/constants/environment.ts",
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
    "@tanstack/eslint-plugin-query",
    "@tanstack/eslint-plugin-router",
    "eslint-plugin-sonarjs",
    "./src/lib/lint/admin-data-plugin.ts",
    "./src/lib/lint/code-style-plugin.ts",
    "./src/lib/lint/hydration-plugin.ts",
    "./src/lib/lint/performance-plugin.ts",
    "./src/lib/lint/radius-plugin.ts",
    "./src/integrations/tailwindcss/tailwindcss.lint-plugin.ts",
    "./src/lib/lint/type-plugin.ts",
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
      files: [
        "src/modules/_core/constants/{analytics,dashboard}.ts",
        "src/presentation/components/custom/admin/**",
        "src/routes/admin*.tsx",
      ],
      rules: { "admin-data/no-literal-data": "error" },
    },
    {
      files: ["src/presentation/**"],
      rules: { "code-style/dom-only-refs": "error" },
    },
    {
      files: ["e2e/**", "scripts/**", "src/**"],
      rules: { "code-style/one-formatter": "error", "code-style/zod-in-zod-files": "error" },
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
        "new-cap": ["error", { capIsNewExceptions: ["GET", "POST"] }],
        "no-magic-numbers": "off",
        "no-restricted-imports": ["error", { paths: [FORWARD_REF_IMPORT] }],
        "react/jsx-no-literals": "off",
        "react/only-export-components": "off",
        "unicorn/no-null": "off",
        "vitest/consistent-test-it": ["error", { fn: "it", withinDescribe: "it" }],
        "vitest/expect-expect": ["error", { assertFunctionNames: ["expect", "expect*", "assert", "assertType"] }],
        "vitest/max-expects": ["error", { max: 15 }],
        "vitest/no-hooks": "off",
        "vitest/no-importing-vitest-globals": "off",
        "vitest/prefer-called-times": "off",
        "vitest/prefer-expect-assertions": "off",
        "vitest/prefer-lowercase-title": ["error", { ignore: ["describe"] }],
        "vitest/prefer-to-be-falsy": "off",
        "vitest/prefer-to-be-truthy": "off",
        "vitest/require-hook": ["error", { allowedFunctionCalls: ["ruleTester.run"] }],
        "vitest/require-test-timeout": "off",
        "vitest/require-top-level-describe": "off",
        "vitest/valid-expect": ["error", { maxArgs: 2 }],
        "vitest/valid-title": ["error", { allowArguments: true, ignoreTypeOfDescribeName: true }],
      },
    },
    {
      files: ["e2e/**"],
      rules: {
        "no-await-in-loop": "off",
        "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: true }],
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
        "node/no-sync": "off",
      },
    },
    {
      files: [...TEST_FILES, "scripts/**", "src/integrations/tailwindcss/tailwindcss.lint-plugin.ts", "src/lib/{build,checks,ci}/**"],
      rules: {
        "node/no-top-level-await": "off",
      },
    },
    {
      files: ["e2e/playwright.config.ts", "src/lib/testing/{lib/git-repository,mocks/cloudflare}.ts", "vite.config.ts"],
      rules: {
        "node/no-process-env": "off",
      },
    },
    {
      files: [...COMMAND_FILES, "e2e/deployed/journey.spec.ts", "e2e/fixtures/test.ts", "src/lib/testing/worker.ts"],
      rules: {
        "no-console": "off",
      },
    },
    {
      files: [
        "*.config.ts",
        "e2e/{global-setup,playwright.config}.ts",
        "src/integrations/{drizzle-orm/drizzle,fumadocs/fumadocs,tailwindcss/tailwindcss.cn}.config.ts",
        "src/integrations/tailwindcss/tailwindcss.lint-plugin.ts",
        "src/lib/lint/*-plugin.ts",
        "src/lib/testing/worker.ts",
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
      files: ["src/presentation/components/custom/settings/__test__/fixtures.tsx", "src/routes/*.{ts,tsx}"],
      rules: {
        "sort-keys": "off",
      },
    },
    {
      files: ["src/routes/*.tsx"],
      rules: {
        "react/only-export-components": "off",
      },
    },
    {
      files: ["src/presentation/components/shadcn/*.tsx"],
      rules: {
        "react/no-multi-comp": "off",
        "react/only-export-components": "off",
      },
    },
    {
      files: ["src/presentation/emails/**"],
      rules: {
        "code-style/no-pass-through-props": "off",
      },
    },
    {
      files: ["src/lib/lint/__test__/performance-plugin.test.ts"],
      rules: {
        "performance/starting-end-value": "off",
        "performance/transition-names-property": "off",
      },
    },
    {
      files: ["src/lib/lint/{radius-plugin,__test__/radius-plugin.test}.ts"],
      rules: {
        "radius/no-off-scale": "off",
      },
    },
    {
      files: [
        "src/integrations/tailwindcss/__test__/tailwindcss.utils.test.ts",
        "src/lib/lint/{type-plugin,__test__/type-plugin.test}.ts",
        "src/presentation/components/custom/social-cards/{page-card,site-card,social-card-frame}.tsx",
      ],
      rules: {
        "type/no-off-scale": "off",
      },
    },
    {
      files: ["src/modules/_core/zod/search-params.ts"],
      rules: {
        "promise/prefer-await-to-then": "off",
      },
    },
    {
      files: ["src/presentation/components/custom/data-grid/data-grid-pending.tsx", "src/presentation/components/shadcn/progress.tsx"],
      rules: {
        "react/forbid-dom-props": "off",
      },
    },
    {
      files: ["src/lib/browser/write-cookie.ts"],
      rules: {
        "unicorn/no-document-cookie": "off",
      },
    },
    {
      files: ["src/lib/errors/result.ts"],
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
      files: ["src/presentation/components/custom/document/structured-data.tsx"],
      rules: {
        "react/no-danger": "off",
      },
    },
  ],
  plugins: ["unicorn", "typescript", "oxc", "react", "jsx-a11y", "import", "promise", "node"],
  rules: {
    ...Object.fromEntries(SONARQUBE.RULES.map((rule) => [`${SONARQUBE.PLUGIN}/${rule}`, "error"])),
    "@tanstack/query/exhaustive-deps": "error",
    "@tanstack/query/infinite-query-property-order": "error",
    "@tanstack/query/mutation-property-order": "error",
    "@tanstack/query/no-rest-destructuring": "error",
    "@tanstack/query/no-unstable-deps": "error",
    "@tanstack/query/no-void-query-fn": "error",
    "@tanstack/query/prefer-query-options": "error",
    "@tanstack/query/stable-query-client": "error",
    "@tanstack/router/create-route-property-order": "error",
    "@tanstack/router/no-unselected-router-state": "error",
    "@tanstack/router/prefer-structural-sharing": "error",
    "@tanstack/router/route-param-names": "error",
    "code-style/always-a-promise": "error",
    "code-style/effect-external-system": "error",
    "code-style/errors-as-results": "error",
    "code-style/ids-from-tables": "error",
    "code-style/named-arguments": "error",
    "code-style/no-absence-comparison": "error",
    "code-style/no-comments": "error",
    "code-style/no-conditional-message-key": "error",
    "code-style/no-hand-typed-dom-props": "error",
    "code-style/no-multiline-ternary": "error",
    "code-style/no-pass-through-props": "error",
    "code-style/no-renaming-alias": "error",
    "code-style/no-single-use-type": "error",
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
    "import/max-dependencies": ["error", { ignoreTypeImports: true, max: 50 }],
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
      { allow: ["@tanstack/react-start/server-only", "**/*.css", "~/src/client", "~/src/integrations/zod/zod.config"] },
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
    "no-use-before-define": ["error", { variables: false }],
    "no-void": ["error", { allowAsStatement: true }],
    "node/no-sync": ["error", { ignores: ["flushSync"] }],
    "one-var": ["error", "never"],
    "oxc/no-async-await": "off",
    "oxc/no-optional-chaining": "off",
    "oxc/no-rest-spread-properties": "off",
    "react/forbid-component-props": ["error", { forbid: [{ allowedFor: ["Table", "TableCell", "TableHead"], propName: "style" }] }],
    "react/forbid-dom-props": ["error", { forbid: ["style"] }],
    "react/function-component-definition": ["error", { namedComponents: "arrow-function", unnamedComponents: "arrow-function" }],
    "react/jsx-filename-extension": ["error", { extensions: [".tsx"] }],
    "react/jsx-max-depth": ["error", { max: 6 }],
    "react/jsx-no-literals": ["error", { allowedStrings: ["$", "(", ")", "/", "×", "·", "←", "→", "✓"] }],
    "react/jsx-props-no-spreading": "off",
    "react/only-export-components": [
      "error",
      {
        allowExportNames: ["ACCOUNT_DELETION_NOTICES", "DASHBOARD_STATS", "LANDING_SECTIONS"],
        customHOCs: ["createLink", "lazyRouteComponent"],
      },
    ],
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
    "typescript/strict-boolean-expressions": ["error", { allowNullableString: true, allowNumber: false, allowString: false }],
    "unicorn/import-style": ["error", { styles: { "node:path": { named: true } } }],
    "unicorn/no-useless-undefined": ["error", { checkArguments: false }],
  },
} satisfies UserConfig["lint"]

export default defineConfig(({ mode }) => ({
  build: { assetsDir: STATIC_FILES.DIRECTORY.BUILD, modulePreload: false },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                { name: "zod", test: ZOD.CONFIG_FILE },
                { includeDependenciesRecursively: false, name: entryChunkOf },
              ],
            },
          },
        },
      },
    },
    ssr: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: { groups: mode === ENVIRONMENT.NAME.TEST ? [{ name: "application", test: WORKERS.SERVER_ENTRY_FILE }] : [] },
          },
        },
        sourcemap: false,
      },
    },
  },
  fmt,
  lint,
  plugins: lazyPlugins(() => VITE_PLUGINS.filter(({ vitest }) => vitest || process.env["VITEST"] !== "true").map(({ load }) => load(mode))),
  preview: { host: LOCAL_SERVER.ADDRESS.HOST, port: LOCAL_SERVER.ADDRESS.PORT },
  resolve: { tsconfigPaths: true },
  server: { port: LOCAL_SERVER.ADDRESS.PORT, strictPort: true, watch: { ignored: ["**/coverage/**"] } },
  staged: { "*": "vp check --fix" },
  test: {
    alias: [
      { find: "cloudflare:workers", replacement: resolve(projectRoot, "src/lib/testing/mocks/cloudflare.ts") },
      { find: "virtual:changelog-pages", replacement: resolve(projectRoot, "src/lib/testing/mocks/changelog-pages.ts") },
      {
        find: /^~\/src\/integrations\/fumadocs\/fumadocs\.collections$/u,
        replacement: resolve(projectRoot, "src/lib/testing/mocks/fumadocs-collections.ts"),
      },
      {
        find: /^@wrksz\/themes(?:\/client(?:\/extended-provider)?)?$/u,
        replacement: resolve(projectRoot, "src/lib/testing/mocks/wrksz-themes.ts"),
      },
    ],
    clearMocks: true,
    coverage: {
      exclude: [
        "**/*.{test,spec}.{ts,tsx}",
        "**/__test__/**",
        "**/*.d.ts",
        "src/routeTree.gen.ts",
        "src/integrations/fumadocs/fumadocs.collections.ts",
        "src/presentation/components/shadcn/**",
        "src/integrations/use-intl/*.d.json.ts",
        "src/lib/testing/**",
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
    restoreMocks: true,
    server: {
      deps: {
        inline: ["better-auth", "use-intl"],
      },
    },
    setupFiles: ["src/lib/testing/setup.ts"],
    unstubEnvs: true,
    unstubGlobals: true,
  },
}))
