import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { ROUTES } from "~/src/routes"

export interface MovedPage {
  readonly from: string
  readonly hash?: string
  readonly to: string
}

export const MOVED_PAGES: readonly MovedPage[] = [
  { from: "/about", to: ROUTES.HOME },
  { from: "/blog/boosting-efficiency-with-server-actions", to: `${ROUTES.DOCS.INDEX}/guides/server-functions` },
  { from: "/blog/caching-and-server-side-rendering-in-nextjs", to: `${ROUTES.DOCS.INDEX}/architecture/caching-and-ssr` },
  { from: "/blog/hello", to: ROUTES.BLOG.INDEX },
  { from: "/blog/quick-start-guide", to: `${ROUTES.DOCS.INDEX}/getting-started/installation` },
  { from: "/blog/serverless-architecture", to: `${ROUTES.BLOG.INDEX}/saas-on-cloudflare-workers-d1-kv-r2` },
  { from: "/blog/serverless-functions-in-nextjs", to: `${ROUTES.BLOG.INDEX}/vercel-vs-cloudflare` },
  { from: "/dashboard", to: ROUTES.APP.INDEX },
  { from: "/dashboard/account", to: ROUTES.APP.SETTINGS.INDEX },
  { from: "/dashboard/settings", to: ROUTES.APP.SETTINGS.INDEX },
  { from: "/docs/about", to: `${ROUTES.DOCS.INDEX}/project/about` },
  { from: "/docs/architecture/caching-and-rsc", to: `${ROUTES.DOCS.INDEX}/architecture/caching-and-ssr` },
  { from: "/docs/architecture/testing-architecture", to: `${ROUTES.DOCS.INDEX}/testing` },
  { from: "/docs/changelog", to: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX },
  { from: "/docs/guides/server-actions", to: `${ROUTES.DOCS.INDEX}/guides/server-functions` },
  { from: "/docs/guides/url-state-with-nuqs", to: `${ROUTES.DOCS.INDEX}/guides/url-state` },
  { from: "/docs/guides/writing-tests", to: `${ROUTES.DOCS.INDEX}/testing/writing-tests` },
  { from: "/docs/integrations/elysia", to: `${ROUTES.DOCS.INDEX}/architecture/api-layer` },
  { from: "/docs/integrations/neon-drizzle", to: `${ROUTES.DOCS.INDEX}/integrations/cloudflare-d1` },
  { from: "/docs/integrations/next-intl", to: `${ROUTES.DOCS.INDEX}/integrations/use-intl` },
  { from: "/docs/integrations/next-safe-action", to: `${ROUTES.DOCS.INDEX}/integrations/server-functions` },
  { from: "/docs/integrations/nuqs", to: `${ROUTES.DOCS.INDEX}/guides/url-state` },
  { from: "/docs/integrations/upstash-redis", to: `${ROUTES.DOCS.INDEX}/integrations/cloudflare-kv` },
  { from: "/docs/integrations/vercel", to: `${ROUTES.DOCS.INDEX}/integrations/cloudflare-workers` },
  { from: "/docs/reference/conventions", to: `${ROUTES.DOCS.INDEX}/conventions` },
  { from: "/docs/reference/file-naming", to: `${ROUTES.DOCS.INDEX}/conventions/files-and-naming` },
  { from: "/docs/roadmap", to: ROUTES.DOCS.PROJECT.ROADMAP },
  { from: "/docs/tooling/ci-cd", to: `${ROUTES.DOCS.INDEX}/testing/ci` },
  { from: "/docs/tooling/env-validation", to: `${ROUTES.DOCS.INDEX}/tooling/environment` },
  { from: "/docs/tooling/graphify", to: `${ROUTES.DOCS.INDEX}/tooling/agent-skills` },
  { from: "/docs/tooling/lint-format", to: `${ROUTES.DOCS.INDEX}/testing/lint-and-format` },
  { from: "/docs/tooling/opensrc", to: `${ROUTES.DOCS.INDEX}/tooling/agent-skills` },
  { from: "/docs/tooling/playwright", to: `${ROUTES.DOCS.INDEX}/testing/browser-tests` },
  { from: "/docs/tooling/test-coverage", to: ROUTES.DOCS.TESTING.COVERAGE },
  { from: "/docs/tooling/testing", to: `${ROUTES.DOCS.INDEX}/testing/unit-tests` },
  { from: "/docs/ui/data-table", to: `${ROUTES.DOCS.INDEX}/ui/data-grid` },
  { from: "/faq", hash: MARKETING_SECTION_IDS.FAQ, to: ROUTES.HOME },
  { from: "/login", to: ROUTES.AUTH.SIGN_IN },
  { from: "/premium", hash: MARKETING_SECTION_IDS.PRICING, to: ROUTES.HOME },
  { from: "/pricing", hash: MARKETING_SECTION_IDS.PRICING, to: ROUTES.HOME },
  { from: "/signin", to: ROUTES.AUTH.SIGN_IN },
  { from: "/signin/magic-link-signin", to: ROUTES.AUTH.SIGN_IN },
  { from: "/signin/password-reset", to: ROUTES.AUTH.FORGOT_PASSWORD },
  { from: "/signin/password-update", to: ROUTES.AUTH.FORGOT_PASSWORD },
  { from: "/signup", to: ROUTES.AUTH.SIGN_UP },
  { from: "/signup/reverify-email", to: ROUTES.AUTH.VERIFY_EMAIL },
  { from: "/signup/verify-email", to: ROUTES.AUTH.VERIFY_EMAIL },
  { from: "/tos", to: ROUTES.TERMS },
]
