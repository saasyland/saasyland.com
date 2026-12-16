import { AFFILIATE_PROGRAM } from "~/src/data/affiliates"
import type { FeatureStatus } from "~/src/data/navigation.constants"

import { ROUTES } from "~/src/routes"

export const FEATURE_SOURCE = {
  CLI: "cli",
  SITE: "site",
} as const

export type FeatureSource = (typeof FEATURE_SOURCE)[keyof typeof FEATURE_SOURCE]

export const FEATURE_SOURCES: readonly FeatureSource[] = [FEATURE_SOURCE.CLI, FEATURE_SOURCE.SITE]

export const FEATURE_GROUP_ANCHOR_PREFIX = "features-"

export const FEATURE_GROUP = {
  ACCOUNTS: "accounts",
  ADMIN: "admin",
  COMPLIANCE: "compliance",
  CONTENT: "content",
  COURSES: "courses",
  EDITORS: "editors",
  GROWTH: "growth",
  LANGUAGES: "languages",
  LICENCES: "licences",
  PAYMENTS: "payments",
  QUALITY: "quality",
  SEO: "seo",
  WORKSPACE: "workspace",
} as const

export type FeatureGroup = (typeof FEATURE_GROUP)[keyof typeof FEATURE_GROUP]

export interface CatalogueFeature {
  readonly docs: string
  readonly highlight?: true
  readonly id: string
  readonly sources: readonly FeatureSource[]
  readonly status?: FeatureStatus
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
      { docs: `${FEATURES_DOCS}/payments`, highlight: true, id: "checkout", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/licences`, highlight: true, id: "merchantOfRecord", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/payments`, highlight: true, id: "portal", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/pricing-models`, highlight: true, id: "regionalPricing", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/products`, highlight: true, id: "discounts", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/licences`, highlight: true, id: "upgrades", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/orders`, highlight: true, id: "refunds", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/licences`, highlight: true, id: "confirmationEmail", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.PAYMENTS,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/licences`, highlight: true, id: "licences", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/cli-licence-api`, highlight: true, id: "licenceApi", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/customer-app`, highlight: true, id: "licencePage", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/licences`, highlight: true, id: "revocation", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.LICENCES,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/email-verification`, highlight: true, id: "password", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/oauth`, highlight: true, id: "oauth", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/two-factor`, highlight: true, id: "twoFactor", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/authentication`, highlight: true, id: "breachedPasswords", sources: SITE_AND_CLI },
    ],
    id: FEATURE_GROUP.ACCOUNTS,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/admin-dashboard`, highlight: true, id: "dashboard", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/users-admin`, highlight: true, id: "users", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/impersonation`, highlight: true, id: "impersonation", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/admin-dashboard`, highlight: true, id: "commandPalette", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/orders`, highlight: true, id: "orders", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/products`, highlight: true, id: "products", sources: SITE_ONLY },
      { docs: `${ROUTES.DOCS.INDEX}/guides/roles-and-permissions`, highlight: true, id: "roles", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/users-admin`, highlight: true, id: "auditLog", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/users-admin`, id: "invitations", sources: SITE_ONLY },
      { docs: ROUTES.DOCS.CLI, id: "live", sources: CLI_ONLY },
    ],
    id: FEATURE_GROUP.ADMIN,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, highlight: true, id: "dataGrid", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, highlight: true, id: "gridFilters", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, highlight: true, id: "gridLayout", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, highlight: true, id: "csvExport", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, highlight: true, id: "rowReorder", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/blog`, highlight: true, id: "blogEditor", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/courses`, highlight: true, id: "courseEditor", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/newsletter`, highlight: true, id: "newsletterEditor", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.EDITORS,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/customer-app`, highlight: true, id: "billing", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/settings`, highlight: true, id: "settings", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/sessions`, highlight: true, id: "sessions", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/settings`, highlight: true, id: "deleteAccount", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/settings`, id: "timeZone", sources: SITE_AND_CLI },
    ],
    id: FEATURE_GROUP.WORKSPACE,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/analytics`, highlight: true, id: "pageViews", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/analytics`, highlight: true, id: "funnel", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/analytics`, highlight: true, id: "retention", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/affiliates`, highlight: true, id: "affiliates", sources: SITE_ONLY, status: AFFILIATE_PROGRAM },
    ],
    id: FEATURE_GROUP.GROWTH,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/docs-site`, highlight: true, id: "docs", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/blog`, highlight: true, id: "blog", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/newsletter`, highlight: true, id: "newsletter", sources: SITE_ONLY },
      { docs: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX, highlight: true, id: "changelog", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/landing-page`, id: "landingPage", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.CONTENT,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/internationalization`, highlight: true, id: "languages", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/docs-site`, highlight: true, id: "translatedDocs", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/email`, highlight: true, id: "emails", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/internationalization`, highlight: true, id: "localeSuggestion", sources: SITE_ONLY },
      { docs: `${ROUTES.DOCS.INDEX}/conventions/german-style`, id: "styleGuides", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.LANGUAGES,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/courses`, highlight: true, id: "catalogue", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/content-access`, highlight: true, id: "courses", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/courses`, highlight: true, id: "progress", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/courses`, highlight: true, id: "materials", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/videos`, highlight: true, id: "videoUploads", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/videos`, highlight: true, id: "streaming", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/videos`, highlight: true, id: "signedLinks", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/videos`, highlight: true, id: "player", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.COURSES,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/seo`, highlight: true, id: "searchSnippets", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/seo`, highlight: true, id: "structuredData", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/seo`, highlight: true, id: "sitemap", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/seo`, highlight: true, id: "indexNow", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.SEO,
  },
  {
    features: [
      { docs: ROUTES.DOCS.TESTING.COVERAGE, highlight: true, id: "coverage", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/testing/unit-tests`, highlight: true, id: "tests", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/testing/ci`, highlight: true, id: "ci", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/conventions`, highlight: true, id: "agents", sources: SITE_AND_CLI },
      { docs: `${ROUTES.DOCS.INDEX}/testing/lint-and-format`, id: "strictCode", sources: SITE_AND_CLI },
      { docs: ROUTES.DOCS.CLI, id: "selfHosting", sources: CLI_ONLY },
      { docs: ROUTES.DOCS.CLI, id: "splitApi", sources: CLI_ONLY },
      { docs: ROUTES.DOCS.CLI, id: "prisma", sources: CLI_ONLY },
    ],
    id: FEATURE_GROUP.QUALITY,
  },
  {
    features: [
      { docs: `${FEATURES_DOCS}/security`, highlight: true, id: "noTrackers", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/security`, highlight: true, id: "securityHeaders", sources: SITE_ONLY },
      { docs: `${ROUTES.DOCS.INDEX}/conventions/accessibility`, highlight: true, id: "accessibility", sources: SITE_AND_CLI },
      { docs: `${FEATURES_DOCS}/legal-pages`, highlight: true, id: "legalPages", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/security`, highlight: true, id: "rateLimits", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/licences`, highlight: true, id: "withdrawal", sources: SITE_ONLY },
      { docs: `${FEATURES_DOCS}/licences`, highlight: true, id: "consent", sources: SITE_ONLY },
      { docs: ROUTES.DOCS.PROJECT.SECURITY_POLICY, highlight: true, id: "disclosure", sources: SITE_ONLY },
    ],
    id: FEATURE_GROUP.COMPLIANCE,
  },
]
