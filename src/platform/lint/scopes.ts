import { PROGRAM_FOLDERS } from "../programs.ts"

export const LINT_SCOPE = {
  ALL: "all",
  BROWSER_TESTS: "browser-tests",
  COMPONENTS_AND_HOOKS: "components-and-hooks",
  EMAILS: "emails",
  HOOKS: "hooks",
  NODE: "node",
  PROGRAMS: "programs",
  RELATIVE_IMPORTS: "relative-imports",
  ROUTE_FILES: "route-files",
  SHADCN: "shadcn",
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
  [LINT_SCOPE.BROWSER_TESTS]: ["e2e/**"],
  [LINT_SCOPE.COMPONENTS_AND_HOOKS]: ["src/presentation/**", "src/hooks/**"],
  [LINT_SCOPE.EMAILS]: ["src/presentation/emails/**"],
  [LINT_SCOPE.HOOKS]: ["src/hooks/**"],
  [LINT_SCOPE.NODE]: ["e2e/**", "src/platform/lint/**", ...PROGRAM_FILES, "*.config.ts", "src/**/*.vite.ts", ...TEST_FILES],
  [LINT_SCOPE.PROGRAMS]: PROGRAM_FILES,
  [LINT_SCOPE.RELATIVE_IMPORTS]: [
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
    "src/platform/lint/scopes.ts",
  ],
  [LINT_SCOPE.ROUTE_FILES]: ["src/routes/*.{ts,tsx}"],
  [LINT_SCOPE.SHADCN]: ["src/presentation/components/shadcn/**"],
  [LINT_SCOPE.SOCIAL_CARD]: [
    "src/presentation/components/custom/social-cards/page-card.tsx",
    "src/presentation/components/custom/social-cards/site-card.tsx",
    "src/presentation/components/custom/social-cards/social-card-frame.tsx",
  ],
  [LINT_SCOPE.TABLE_FEATURES]: ["src/integrations/tanstack-table/table.features.ts"],
  [LINT_SCOPE.TESTS]: TEST_FILES,
  [LINT_SCOPE.TOOL_ENTRIES]: [
    "*.config.ts",
    "e2e/global-setup.ts",
    "e2e/playwright.config.ts",
    "src/integrations/*/*.config.ts",
    "src/presentation/theme/cn.config.ts",
    "src/platform/lint/*-plugin.ts",
    "src/server.ts",
    "src/platform/testing/worker.ts",
  ],
} as const satisfies Record<ScopedLint, readonly string[]>
