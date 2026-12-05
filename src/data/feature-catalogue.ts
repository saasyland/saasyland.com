import { ROUTES } from "~/src/routes"

export const FEATURE_SOURCE = {
  CLI: "cli",
  SITE: "site",
} as const

export type FeatureSource = (typeof FEATURE_SOURCE)[keyof typeof FEATURE_SOURCE]

export const FEATURE_SOURCES: readonly FeatureSource[] = [FEATURE_SOURCE.SITE, FEATURE_SOURCE.CLI]

export const FEATURE_GROUP = {
  ACCOUNTS: "accounts",
  ADMIN: "admin",
  COMPLIANCE: "compliance",
  CONTENT: "content",
  LANGUAGES: "languages",
  PAYMENTS: "payments",
  QUALITY: "quality",
  WORKSPACE: "workspace",
} as const

export type FeatureGroup = (typeof FEATURE_GROUP)[keyof typeof FEATURE_GROUP]

export interface CatalogueFeature {
  readonly docs: string
  readonly highlight?: true
  readonly id: string
  readonly sources: readonly FeatureSource[]
}

export interface CatalogueGroup {
  readonly features: readonly CatalogueFeature[]
  readonly id: FeatureGroup
}

const SITE_ONLY: readonly FeatureSource[] = [FEATURE_SOURCE.SITE]

const CLI_ONLY: readonly FeatureSource[] = [FEATURE_SOURCE.CLI]

const SITE_AND_CLI: readonly FeatureSource[] = FEATURE_SOURCES

const FEATURES_DOCS = `${ROUTES.DOCS.INDEX}/features`

export const FEATURE_CATALOGUE: readonly CatalogueGroup[] = [
  {
    features: [
      { docs: `${FEATURES_DOCS}/email-verification`, highlight: true, id: "password", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/oauth`, highlight: true, id: "oauth", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/two-factor`, highlight: true, id: "twoFactor", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/password-reset`, id: "breachedPasswords", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/sessions`, id: "sessions", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/email`, id: "emails", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/users-admin`, id: "invitations", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.ACCOUNTS,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/payments`, highlight: true, id: "checkout", sources: SITE_AND_CLI },
      { docs: ROUTES.DOCS.CLI, id: "stripe", sources: CLI_ONLY },
      { docs: `${FEATURES_DOCS}/licences`, highlight: true, id: "licences", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/cli-licence-api`, id: "licenceApi", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/landing-page`, highlight: true, id: "regionalPricing", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/licences`, id: "upgrades", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/products`, id: "discounts", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.PAYMENTS,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/admin-dashboard`, highlight: true, id: "dashboard", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/users-admin`, highlight: true, id: "users", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/impersonation`, id: "impersonation", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, id: "dataGrid", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/orders`, id: "orders", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/admin-dashboard`, id: "commandPalette", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/products`, id: "products", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/orders`, id: "refunds", sources: SITE_ONLY },
      { docs: `${ROUTES.DOCS.INDEX}/guides/roles-and-permissions`, highlight: true, id: "roles", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/users-admin`, id: "auditLog", sources: SITE_ONLY },
      { docs: ROUTES.DOCS.CLI, id: "live", sources: CLI_ONLY },
    ],
    id: FEATURE_GROUP.ADMIN,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/payments`, highlight: true, id: "billing", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/account`, highlight: true, id: "settings", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/account`, highlight: true, id: "deleteAccount", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/settings`, id: "timeZone", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/customer-app`, id: "licencePage", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.WORKSPACE,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/docs-site`, highlight: true, id: "docs", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/blog`, highlight: true, id: "blog", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/courses`, highlight: true, id: "courses", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/courses`, id: "courseEditor", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/blog`, id: "blogEditor", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/newsletter`, id: "newsletter", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.CONTENT,
  },
  {
    features: [
      { docs: ROUTES.DOCS.TOOLING.TEST_COVERAGE, highlight: true, id: "coverage", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/tooling/testing`, id: "tests", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/conventions`, highlight: true, id: "agents", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/tooling/ci-cd`, highlight: true, id: "ci", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/tooling/lint-format`, id: "strictCode", sources: SITE_AND_CLI },
      { docs: ROUTES.DOCS.CLI, id: "selfHosting", sources: CLI_ONLY },
      { docs: ROUTES.DOCS.CLI, id: "splitApi", sources: CLI_ONLY },
      { docs: ROUTES.DOCS.CLI, id: "prisma", sources: CLI_ONLY },
    ],
    id: FEATURE_GROUP.QUALITY,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/internationalization`, highlight: true, id: "languages", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/docs-site`, id: "translatedDocs", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/conventions/german-style`, id: "styleGuides", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/seo`, highlight: true, id: "searchSnippets", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/seo`, highlight: true, id: "sitemap", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/seo`, id: "indexNow", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.LANGUAGES,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/security`, highlight: true, id: "noTrackers", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/security`, highlight: true, id: "securityHeaders", sources: SITE_ONLY },
      { docs: `${ROUTES.DOCS.INDEX}/conventions/accessibility`, highlight: true, id: "accessibility", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/licences`, id: "withdrawal", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/licences`, id: "consent", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/legal-pages`, id: "legalPages", sources: SITE_ONLY },
      { docs: ROUTES.DOCS.PROJECT.SECURITY_POLICY, id: "disclosure", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.COMPLIANCE,
  },
]
