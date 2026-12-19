import { PROGRAM_FOLDERS } from "../programs.ts"

export const LINT_CRITERION = {
  CONTRADICTS: "contradicts",
  FALSE_POSITIVES: "false-positives",
  LIMIT: "limit",
  NOT_IN_TOOLCHAIN: "not-in-toolchain",
  PENDING: "pending",
  STRICTER: "stricter",
} as const

export type LintCriterion = (typeof LINT_CRITERION)[keyof typeof LINT_CRITERION]

export const LINT_EXCEPTION_CRITERIA: readonly LintCriterion[] = [
  LINT_CRITERION.CONTRADICTS,
  LINT_CRITERION.NOT_IN_TOOLCHAIN,
  LINT_CRITERION.FALSE_POSITIVES,
]

export const LINT_PRINTED_CRITERIA: readonly LintCriterion[] = [...LINT_EXCEPTION_CRITERIA, LINT_CRITERION.LIMIT, LINT_CRITERION.STRICTER]

export const LINT_SCOPE = {
  ALL: "all",
  CLASS_TOOLING: "class-tooling",
  COMPONENTS_AND_HOOKS: "components-and-hooks",
  NODE: "node",
  PROGRAMS: "programs",
  RELATIVE_IMPORTS: "relative-imports",
  ROUTE_FILES: "route-files",
  SOCIAL_CARD: "social-card",
  TABLE_FEATURES: "table-features",
  TESTS: "tests",
  TOOL_ENTRIES: "tool-entries",
} as const

export type LintScope = (typeof LINT_SCOPE)[keyof typeof LINT_SCOPE]

export type ScopedLint = Exclude<LintScope, typeof LINT_SCOPE.ALL>

const TEST_FILES = ["src/**/*.test.{ts,tsx}", "src/**/__test__/**", "src/platform/testing/**"] as const

const PROGRAM_FILES = PROGRAM_FOLDERS.map((folder) => `${folder}/**`)

export const LINT_SCOPE_FILES = {
  [LINT_SCOPE.CLASS_TOOLING]: [
    "src/platform/lint/radius-plugin.ts",
    "src/platform/lint/type-plugin.ts",
    "src/platform/lint/__test__/performance-plugin.test.ts",
    "src/platform/lint/__test__/radius-plugin.test.ts",
    "src/platform/lint/__test__/tailwind-plugin.test.ts",
    "src/platform/lint/__test__/type-plugin.test.ts",
    "src/lib/__test__/cn.test.ts",
  ],
  [LINT_SCOPE.COMPONENTS_AND_HOOKS]: ["src/presentation/**", "src/hooks/**"],
  [LINT_SCOPE.NODE]: ["src/platform/lint/**", ...PROGRAM_FILES, "*.config.ts", "src/**/*.vite.ts", ...TEST_FILES],
  [LINT_SCOPE.PROGRAMS]: PROGRAM_FILES,
  [LINT_SCOPE.RELATIVE_IMPORTS]: [
    "src/data/repository-stars.ts",
    "src/integrations/fumadocs/fumadocs.changelog.ts",
    "src/integrations/fumadocs/fumadocs.changelog.vite.ts",
    "src/integrations/fumadocs/fumadocs.indexes.vite.ts",
    "src/integrations/fumadocs/fumadocs.schema.ts",
    "src/integrations/github/github.constants.ts",
    "src/integrations/tailwindcss/tailwindcss.vite.ts",
    "src/integrations/use-intl/i18n.vite.ts",
    "src/lib/changelog-page.ts",
    "src/lib/changelog.ts",
    "src/lib/prerender.ts",
    "src/lib/workspace-routes.ts",
    "src/modules/_core/constants/api.ts",
    "src/platform/deployed-worker.vite.ts",
    "src/platform/dev-site-icons.vite.ts",
    "src/platform/dev-warmup.vite.ts",
    "src/platform/lint/exceptions.ts",
  ],
  [LINT_SCOPE.ROUTE_FILES]: ["src/routes/*.{ts,tsx}"],
  [LINT_SCOPE.SOCIAL_CARD]: ["src/presentation/social-card.tsx"],
  [LINT_SCOPE.TABLE_FEATURES]: ["src/integrations/tanstack-table/table.features.ts"],
  [LINT_SCOPE.TESTS]: TEST_FILES,
  [LINT_SCOPE.TOOL_ENTRIES]: [
    "*.config.ts",
    "src/integrations/*/*.config.ts",
    "src/presentation/theme/cn.config.ts",
    "src/platform/lint/*-plugin.ts",
    "src/server.ts",
    "src/platform/testing/worker.ts",
  ],
} as const satisfies Record<ScopedLint, readonly string[]>

export type LintOption = boolean | number | string | readonly LintOption[] | { readonly [key: string]: LintOption }

export interface LintException {
  readonly criterion: LintCriterion
  readonly options?: readonly [LintOption, ...LintOption[]]
  readonly reason: string
  readonly rule: string
  readonly scope: LintScope
}

const HTTP_METHOD_HANDLERS = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]

export const LINT_EXCEPTIONS: readonly LintException[] = [
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "automatic-jsx-runtime", rule: "react/react-in-jsx-scope", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "modern-syntax", rule: "oxc/no-async-await", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "modern-syntax", rule: "oxc/no-optional-chaining", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "modern-syntax", rule: "oxc/no-rest-spread-properties", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "no-node-server", rule: "node/no-sync", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "esm-scripts", rule: "node/no-top-level-await", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "no-node-callbacks", rule: "node/callback-return", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "runs-in-node", rule: "import/no-nodejs-modules", scope: LINT_SCOPE.NODE },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "runs-in-node", rule: "node/no-process-env", scope: LINT_SCOPE.NODE },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "social-card", rule: "type/no-off-scale", scope: LINT_SCOPE.SOCIAL_CARD },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "test-fixtures", rule: "admin-data/no-literal-data", scope: LINT_SCOPE.TESTS },
  {
    criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN,
    reason: "tests-do-not-hydrate",
    rule: "hydration/no-clock-or-locale-in-render",
    scope: LINT_SCOPE.TESTS,
  },
  { criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN, reason: "test-fixture-text", rule: "react/jsx-no-literals", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "named-exports", rule: "import/no-named-export", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "named-exports", rule: "import/prefer-default-export", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "exports-at-declarations", rule: "import/group-exports", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "exports-at-declarations", rule: "import/exports-last", scope: LINT_SCOPE.ALL },
  {
    criterion: LINT_CRITERION.CONTRADICTS,
    reason: "default-export-entries",
    rule: "import/no-default-export",
    scope: LINT_SCOPE.TOOL_ENTRIES,
  },
  {
    criterion: LINT_CRITERION.CONTRADICTS,
    reason: "relative-import-graph",
    rule: "import/no-relative-parent-imports",
    scope: LINT_SCOPE.RELATIVE_IMPORTS,
  },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "single-line-ternaries", rule: "no-ternary", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "explicit-undefined-checks", rule: "no-undefined", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "spread-props", rule: "react/jsx-props-no-spreading", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "companion-components", rule: "react/no-multi-comp", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "lists-beside-components", rule: "react/only-export-components", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "classname-props", rule: "react/forbid-component-props", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "children-contracts", rule: "react/no-react-children", scope: LINT_SCOPE.ALL },
  {
    criterion: LINT_CRITERION.CONTRADICTS,
    reason: "inferred-callbacks",
    rule: "typescript/explicit-function-return-type",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.CONTRADICTS,
    reason: "bare-return",
    rule: "typescript/consistent-return",
    scope: LINT_SCOPE.COMPONENTS_AND_HOOKS,
  },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "route-option-order", rule: "sort-keys", scope: LINT_SCOPE.ROUTE_FILES },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "table-feature-order", rule: "sort-keys", scope: LINT_SCOPE.TABLE_FEATURES },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "null-in-tests", rule: "unicorn/no-null", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "setup-in-hooks", rule: "vitest/no-hooks", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "import-vitest", rule: "vitest/no-importing-vitest-globals", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "called-once", rule: "vitest/prefer-called-times", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "require-assertions", rule: "vitest/prefer-expect-assertions", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "strict-boolean-matchers", rule: "vitest/prefer-to-be-falsy", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "strict-boolean-matchers", rule: "vitest/prefer-to-be-truthy", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.CONTRADICTS, reason: "project-timeouts", rule: "vitest/require-test-timeout", scope: LINT_SCOPE.TESTS },
  {
    criterion: LINT_CRITERION.CONTRADICTS,
    options: [{ allowAsStatement: true }],
    reason: "void-statement",
    rule: "no-void",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.CONTRADICTS,
    options: [{ classes: false, functions: false, variables: false }],
    reason: "use-before-define",
    rule: "no-use-before-define",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.CONTRADICTS,
    options: [{ ignoreDeclarationSort: true }],
    reason: "formatter-sorts-imports",
    rule: "sort-imports",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.CONTRADICTS,
    options: [{ checkArguments: false }],
    reason: "required-undefined-argument",
    rule: "unicorn/no-useless-undefined",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.CONTRADICTS,
    options: [{ exceptions: ["_", "m", "t"], properties: "never" }],
    reason: "short-names",
    rule: "id-length",
    scope: LINT_SCOPE.ALL,
  },
  { criterion: LINT_CRITERION.FALSE_POSITIVES, reason: "zod-catch", rule: "promise/prefer-await-to-then", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.FALSE_POSITIVES, reason: "callback-names", rule: "promise/prefer-await-to-callbacks", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.FALSE_POSITIVES, reason: "autofocus-on-open", rule: "jsx-a11y/no-autofocus", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.FALSE_POSITIVES, reason: "json-ld", rule: "react/no-danger", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.FALSE_POSITIVES, reason: "rollup-bundle", rule: "typescript/no-dynamic-delete", scope: LINT_SCOPE.ALL },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    reason: "void-type-arguments",
    rule: "typescript/no-invalid-void-type",
    scope: LINT_SCOPE.ALL,
  },
  { criterion: LINT_CRITERION.FALSE_POSITIVES, reason: "cookie-store", rule: "unicorn/no-document-cookie", scope: LINT_SCOPE.ALL },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    reason: "class-tooling",
    rule: "performance/starting-end-value",
    scope: LINT_SCOPE.CLASS_TOOLING,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    reason: "class-tooling",
    rule: "performance/transition-names-property",
    scope: LINT_SCOPE.CLASS_TOOLING,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    reason: "class-tooling",
    rule: "radius/no-off-scale",
    scope: LINT_SCOPE.CLASS_TOOLING,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    reason: "class-tooling",
    rule: "tailwind/canonical-classes",
    scope: LINT_SCOPE.CLASS_TOOLING,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    reason: "class-tooling",
    rule: "type/mono-for-code",
    scope: LINT_SCOPE.CLASS_TOOLING,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    reason: "class-tooling",
    rule: "type/no-off-scale",
    scope: LINT_SCOPE.CLASS_TOOLING,
  },
  { criterion: LINT_CRITERION.FALSE_POSITIVES, reason: "program-output", rule: "no-console", scope: LINT_SCOPE.PROGRAMS },
  { criterion: LINT_CRITERION.FALSE_POSITIVES, reason: "ordered-requests", rule: "no-await-in-loop", scope: LINT_SCOPE.TESTS },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    reason: "fresh-mock-values",
    rule: "vitest/prefer-mock-promise-shorthand",
    scope: LINT_SCOPE.TESTS,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    reason: "fresh-mock-values",
    rule: "vitest/prefer-mock-return-shorthand",
    scope: LINT_SCOPE.TESTS,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ allow: ["error", "warn"] }],
    reason: "worker-logs",
    rule: "no-console",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ allowedStrings: ["$", "(", ")", "/", "×", "·", "←", "→", "✓"] }],
    reason: "glyphs",
    rule: "react/jsx-no-literals",
    scope: LINT_SCOPE.ALL,
  },
  { criterion: LINT_CRITERION.PENDING, reason: "structure-pending", rule: "import/no-nodejs-modules", scope: LINT_SCOPE.ALL },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ allowForLoopAfterthoughts: true }],
    reason: "for-loop-increment",
    rule: "no-plusplus",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ capIsNewExceptions: HTTP_METHOD_HANDLERS }],
    reason: "http-method-handlers",
    rule: "new-cap",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ allow: ["_splat", "__executeServer"] }],
    reason: "router-names",
    rule: "no-underscore-dangle",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ allow: ["@tanstack/react-start/server-only", "**/*.css", "~/src/integrations/zod/zod.config"] }],
    reason: "side-effect-imports",
    rule: "import/no-unassigned-import",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [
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
    reason: "namespace-objects",
    rule: "import/no-namespace",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ ignoreElements: ["audio", "canvas", "embed", "input", "td", "textarea", "tr", "video"] }],
    reason: "empty-cells",
    rule: "jsx-a11y/control-has-associated-label",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [
      {
        alert: ["onKeyUp", "onKeyDown", "onKeyPress"],
        body: ["onError", "onLoad"],
        dialog: ["onKeyUp", "onKeyDown", "onKeyPress"],
        handlers: ["onClick", "onError", "onLoad", "onMouseDown", "onMouseUp", "onKeyPress", "onKeyDown", "onKeyUp"],
        iframe: ["onError", "onLoad"],
        img: ["onError", "onLoad"],
      },
    ],
    reason: "details-blur",
    rule: "jsx-a11y/no-noninteractive-element-interactions",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ allowAsProps: true }],
    reason: "render-functions",
    rule: "react/no-unstable-nested-components",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [
      {
        allow: [
          { from: "package", name: "NotFoundError", package: "@tanstack/router-core" },
          { from: "package", name: "Redirect", package: "@tanstack/router-core" },
        ],
      },
    ],
    reason: "router-throws",
    rule: "typescript/only-throw-error",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ additionalTestBlockFunctions: ["afterEach"] }],
    reason: "after-each-checks",
    rule: "vitest/no-standalone-expect",
    scope: LINT_SCOPE.TESTS,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ ignore: ["describe"] }],
    reason: "describe-subjects",
    rule: "vitest/prefer-lowercase-title",
    scope: LINT_SCOPE.TESTS,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ maxArgs: 2 }],
    reason: "expect-message",
    rule: "vitest/valid-expect",
    scope: LINT_SCOPE.TESTS,
  },
  {
    criterion: LINT_CRITERION.FALSE_POSITIVES,
    options: [{ allowArguments: true, ignoreTypeOfDescribeName: true }],
    reason: "constant-titles",
    rule: "vitest/valid-title",
    scope: LINT_SCOPE.TESTS,
  },
  {
    criterion: LINT_CRITERION.PENDING,
    reason: "test-style-pending",
    rule: "import/consistent-type-specifier-style",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.PENDING,
    reason: "test-style-pending",
    rule: "typescript/no-import-type-side-effects",
    scope: LINT_SCOPE.ALL,
  },
  { criterion: LINT_CRITERION.PENDING, reason: "types-pending", rule: "typescript/prefer-readonly-parameter-types", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.PENDING, reason: "types-pending", rule: "typescript/promise-function-async", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.PENDING, reason: "types-pending", rule: "typescript/explicit-module-boundary-types", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "no-magic-numbers", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "class-methods-use-this", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "import/no-namespace", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "no-empty-function", scope: LINT_SCOPE.TESTS },
  {
    criterion: LINT_CRITERION.PENDING,
    reason: "test-style-pending",
    rule: "typescript/explicit-member-accessibility",
    scope: LINT_SCOPE.TESTS,
  },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/max-expects", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/no-conditional-in-test", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/no-large-snapshots", scope: LINT_SCOPE.TESTS },
  {
    criterion: LINT_CRITERION.PENDING,
    reason: "test-style-pending",
    rule: "vitest/padding-around-after-all-blocks",
    scope: LINT_SCOPE.TESTS,
  },
  {
    criterion: LINT_CRITERION.PENDING,
    reason: "test-style-pending",
    rule: "vitest/padding-around-after-each-blocks",
    scope: LINT_SCOPE.TESTS,
  },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/padding-around-all", scope: LINT_SCOPE.TESTS },
  {
    criterion: LINT_CRITERION.PENDING,
    reason: "test-style-pending",
    rule: "vitest/padding-around-before-all-blocks",
    scope: LINT_SCOPE.TESTS,
  },
  {
    criterion: LINT_CRITERION.PENDING,
    reason: "test-style-pending",
    rule: "vitest/padding-around-before-each-blocks",
    scope: LINT_SCOPE.TESTS,
  },
  {
    criterion: LINT_CRITERION.PENDING,
    reason: "test-style-pending",
    rule: "vitest/padding-around-describe-blocks",
    scope: LINT_SCOPE.TESTS,
  },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/padding-around-expect-groups", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/padding-around-test-blocks", scope: LINT_SCOPE.TESTS },
  {
    criterion: LINT_CRITERION.PENDING,
    reason: "test-style-pending",
    rule: "vitest/prefer-describe-function-title",
    scope: LINT_SCOPE.TESTS,
  },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/prefer-expect-resolves", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/prefer-import-in-mock", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/prefer-strict-equal", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/require-hook", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/require-mock-type-parameters", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "test-style-pending", rule: "vitest/require-top-level-describe", scope: LINT_SCOPE.TESTS },
  { criterion: LINT_CRITERION.PENDING, reason: "structure-pending", rule: "import/max-dependencies", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.PENDING, reason: "structure-pending", rule: "react/jsx-max-depth", scope: LINT_SCOPE.ALL },
  { criterion: LINT_CRITERION.LIMIT, options: [{ max: 800 }], reason: "measured-limit", rule: "max-lines", scope: LINT_SCOPE.ALL },
  {
    criterion: LINT_CRITERION.LIMIT,
    options: [{ max: 150 }],
    reason: "measured-limit",
    rule: "max-lines-per-function",
    scope: LINT_SCOPE.ALL,
  },
  { criterion: LINT_CRITERION.LIMIT, options: [{ max: 20 }], reason: "measured-limit", rule: "max-statements", scope: LINT_SCOPE.ALL },
  {
    criterion: LINT_CRITERION.LIMIT,
    options: [{ ignore: [0, 1] }],
    reason: "zero-and-one",
    rule: "no-magic-numbers",
    scope: LINT_SCOPE.ALL,
  },
  { criterion: LINT_CRITERION.STRICTER, options: ["never"], reason: "one-declaration", rule: "one-var", scope: LINT_SCOPE.ALL },
  {
    criterion: LINT_CRITERION.STRICTER,
    options: [{ namedComponents: "arrow-function", unnamedComponents: "arrow-function" }],
    reason: "arrow-components",
    rule: "react/function-component-definition",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.CONTRADICTS,
    options: [{ extensions: [".tsx"] }],
    reason: "tsx-files",
    rule: "react/jsx-filename-extension",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.STRICTER,
    options: [{ styles: { "node:path": { named: true } } }],
    reason: "named-node-path",
    rule: "unicorn/import-style",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.STRICTER,
    options: [{ "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true }],
    reason: "no-ts-directives",
    rule: "typescript/ban-ts-comment",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.STRICTER,
    options: [{ assertionStyle: "never" }],
    reason: "no-assertions",
    rule: "typescript/consistent-type-assertions",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.STRICTER,
    options: [{ ignoreStringArrays: false }],
    reason: "sort-compare",
    rule: "typescript/require-array-sort-compare",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.STRICTER,
    options: [{ allowNumber: false, allowString: false }],
    reason: "explicit-conditions",
    rule: "typescript/strict-boolean-expressions",
    scope: LINT_SCOPE.ALL,
  },
  {
    criterion: LINT_CRITERION.STRICTER,
    options: [{ fn: "it", withinDescribe: "it" }],
    reason: "it-tests",
    rule: "vitest/consistent-test-it",
    scope: LINT_SCOPE.TESTS,
  },
  {
    criterion: LINT_CRITERION.STRICTER,
    options: [{ assertFunctionNames: ["expect", "expect*", "assert", "assertType"] }],
    reason: "expect-helpers",
    rule: "vitest/expect-expect",
    scope: LINT_SCOPE.TESTS,
  },
]

export const LINT_ERROR = "error"

const LINT_OFF = "off"

const lintSetting = ({ options }: LintException): [typeof LINT_ERROR, ...LintOption[]] | typeof LINT_OFF => {
  if (!options) {
    return LINT_OFF
  }

  return [LINT_ERROR, ...options]
}

export const lintExceptionsIn = (scope: LintScope) =>
  Object.fromEntries(
    LINT_EXCEPTIONS.filter((exception) => exception.scope === scope).map((exception) => [exception.rule, lintSetting(exception)]),
  )

export const LINT_EXCEPTION_OVERRIDES = Object.values(LINT_SCOPE)
  .filter((scope) => scope !== LINT_SCOPE.ALL && scope !== LINT_SCOPE.TESTS)
  .map((scope) => ({ files: [...LINT_SCOPE_FILES[scope]], rules: lintExceptionsIn(scope) }))
