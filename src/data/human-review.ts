export const HUMAN_REVIEW_LABEL = "human-review-approved"

export const HUMAN_REVIEW_PATHS = [
  "src/integrations/drizzle-orm/migrations/",
  "src/modules/license/license.webhooks.ts",
  "src/modules/license/use-cases/",
  "src/integrations/polar/",
  "src/integrations/affonso/",
  "src/integrations/better-auth/",
  "src/modules/lesson/lesson.access.ts",
  "src/modules/license/license.api.ts",
  "src/routes/api/cli.v1.*",
  "wrangler.jsonc",
  ".env*",
  ".github/workflows/",
  "vite.config.ts",
  "playwright.config.ts",
  "scripts/check-*.ts",
  "scripts/*-lint-plugin.ts",
  ".vite-hooks/",
  ".claude/settings.json",
  "src/data/human-review.ts",
] as const
