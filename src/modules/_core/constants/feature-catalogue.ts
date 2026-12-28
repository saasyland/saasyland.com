import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"

import { FEATURE } from "~/src/modules/_core/constants/feature"
import type { FeatureCatalogue } from "~/src/modules/_core/types/feature-catalogue"

import { ROUTES } from "~/src/routes"

export const FEATURE_CATALOGUE: readonly FeatureCatalogue["group"][] = [
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/payments`, highlight: true, id: "checkout", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/licences`, highlight: true, id: "merchantOfRecord", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/payments`, highlight: true, id: "portal", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/pricing-models`, highlight: true, id: "regionalPricing", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/products`, highlight: true, id: "discounts", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/licences`, highlight: true, id: "upgrades", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/orders`, highlight: true, id: "refunds", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/licences`, highlight: true, id: "confirmationEmail", sources: [FEATURE.SOURCE.SITE] },
    ],
    id: FEATURE.GROUP.PAYMENTS,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/licences`, highlight: true, id: "licences", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/cli-licence-api`, highlight: true, id: "licenceApi", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/customer-app`, highlight: true, id: "licencePage", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/licences`, highlight: true, id: "revocation", sources: [FEATURE.SOURCE.SITE] },
    ],
    id: FEATURE.GROUP.LICENCES,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/email-verification`, highlight: true, id: "password", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/oauth`, highlight: true, id: "oauth", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/two-factor`, highlight: true, id: "twoFactor", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/authentication`, highlight: true, id: "breachedPasswords", sources: FEATURE.SOURCES },
    ],
    id: FEATURE.GROUP.ACCOUNTS,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/admin-dashboard`, highlight: true, id: "dashboard", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/users-admin`, highlight: true, id: "users", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/impersonation`, highlight: true, id: "impersonation", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/admin-dashboard`, highlight: true, id: "commandPalette", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/orders`, highlight: true, id: "orders", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/products`, highlight: true, id: "products", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/guides/roles-and-permissions`, highlight: true, id: "roles", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/users-admin`, highlight: true, id: "auditLog", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/users-admin`, id: "invitations", sources: [FEATURE.SOURCE.SITE] },
      { docs: ROUTES.DOCS.CLI, id: "live", sources: [FEATURE.SOURCE.CLI] },
    ],
    id: FEATURE.GROUP.ADMIN,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, highlight: true, id: "dataGrid", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, highlight: true, id: "gridFilters", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, highlight: true, id: "gridLayout", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, highlight: true, id: "csvExport", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/ui/data-grid`, highlight: true, id: "rowReorder", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/blog`, highlight: true, id: "blogEditor", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/courses`, highlight: true, id: "courseEditor", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/newsletter`, highlight: true, id: "newsletterEditor", sources: [FEATURE.SOURCE.SITE] },
    ],
    id: FEATURE.GROUP.EDITORS,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/customer-app`, highlight: true, id: "billing", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/settings`, highlight: true, id: "settings", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/sessions`, highlight: true, id: "sessions", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/settings`, highlight: true, id: "deleteAccount", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/settings`, id: "timeZone", sources: FEATURE.SOURCES },
    ],
    id: FEATURE.GROUP.WORKSPACE,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/analytics`, highlight: true, id: "pageViews", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/analytics`, highlight: true, id: "funnel", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/analytics`, highlight: true, id: "retention", sources: [FEATURE.SOURCE.SITE] },
      {
        docs: `${ROUTES.DOCS.INDEX}/features/affiliates`,
        highlight: true,
        id: "affiliates",
        sources: [FEATURE.SOURCE.SITE],
        status: AFFONSO.PROGRAM,
      },
    ],
    id: FEATURE.GROUP.GROWTH,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/docs-site`, highlight: true, id: "docs", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/blog`, highlight: true, id: "blog", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/newsletter`, highlight: true, id: "newsletter", sources: [FEATURE.SOURCE.SITE] },
      { docs: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX, highlight: true, id: "changelog", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/landing-page`, id: "landingPage", sources: [FEATURE.SOURCE.SITE] },
    ],
    id: FEATURE.GROUP.CONTENT,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/internationalization`, highlight: true, id: "languages", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/docs-site`, highlight: true, id: "translatedDocs", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/email`, highlight: true, id: "emails", sources: FEATURE.SOURCES },
      {
        docs: `${ROUTES.DOCS.INDEX}/features/internationalization`,
        highlight: true,
        id: "localeSuggestion",
        sources: [FEATURE.SOURCE.SITE],
      },
      { docs: `${ROUTES.DOCS.INDEX}/conventions/german-style`, id: "styleGuides", sources: [FEATURE.SOURCE.SITE] },
    ],
    id: FEATURE.GROUP.LANGUAGES,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/courses`, highlight: true, id: "catalogue", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/content-access`, highlight: true, id: "courses", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/courses`, highlight: true, id: "progress", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/courses`, highlight: true, id: "materials", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/videos`, highlight: true, id: "videoUploads", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/videos`, highlight: true, id: "streaming", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/videos`, highlight: true, id: "signedLinks", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/videos`, highlight: true, id: "player", sources: [FEATURE.SOURCE.SITE] },
    ],
    id: FEATURE.GROUP.COURSES,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/seo`, highlight: true, id: "searchSnippets", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/seo`, highlight: true, id: "structuredData", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/seo`, highlight: true, id: "sitemap", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/seo`, highlight: true, id: "indexNow", sources: [FEATURE.SOURCE.SITE] },
    ],
    id: FEATURE.GROUP.SEO,
  },
  {
    features: [
      { docs: ROUTES.DOCS.TESTING.COVERAGE, highlight: true, id: "coverage", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/testing/unit-tests`, highlight: true, id: "tests", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/testing/ci`, highlight: true, id: "ci", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/conventions`, highlight: true, id: "agents", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/testing/lint-and-format`, id: "strictCode", sources: FEATURE.SOURCES },
      { docs: ROUTES.DOCS.CLI, id: "selfHosting", sources: [FEATURE.SOURCE.CLI] },
      { docs: ROUTES.DOCS.CLI, id: "splitApi", sources: [FEATURE.SOURCE.CLI] },
      { docs: ROUTES.DOCS.CLI, id: "prisma", sources: [FEATURE.SOURCE.CLI] },
    ],
    id: FEATURE.GROUP.QUALITY,
  },
  {
    features: [
      { docs: `${ROUTES.DOCS.INDEX}/features/security`, highlight: true, id: "noTrackers", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/security`, highlight: true, id: "securityHeaders", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/conventions/accessibility`, highlight: true, id: "accessibility", sources: FEATURE.SOURCES },
      { docs: `${ROUTES.DOCS.INDEX}/features/legal-pages`, highlight: true, id: "legalPages", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/security`, highlight: true, id: "rateLimits", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/licences`, highlight: true, id: "withdrawal", sources: [FEATURE.SOURCE.SITE] },
      { docs: `${ROUTES.DOCS.INDEX}/features/licences`, highlight: true, id: "consent", sources: [FEATURE.SOURCE.SITE] },
      { docs: ROUTES.DOCS.PROJECT.SECURITY_POLICY, highlight: true, id: "disclosure", sources: [FEATURE.SOURCE.SITE] },
    ],
    id: FEATURE.GROUP.COMPLIANCE,
  },
]
