import { AFFILIATES_FLOWS } from "~/e2e/data/affiliates.flows"
import { ANALYTICS_FLOWS } from "~/e2e/data/analytics.flows"
import { AUTH_ADMIN_FLOWS } from "~/e2e/data/auth.admin.flows"
import { AUTH_FLOWS } from "~/e2e/data/auth.flows"
import { AUTH_WORKSPACE_FLOWS } from "~/e2e/data/auth.workspace.flows"
import { BILLING_FLOWS } from "~/e2e/data/billing.flows"
import { CATALOGUE_FLOWS } from "~/e2e/data/catalogue.flows"
import { CONTENT_FLOWS } from "~/e2e/data/content.flows"
import { CORE_FLOWS } from "~/e2e/data/core.flows"
import { COURSES_ADMIN_FLOWS } from "~/e2e/data/courses.admin.flows"
import { COURSES_FLOWS } from "~/e2e/data/courses.flows"
import { LEGAL_FLOWS } from "~/e2e/data/legal.flows"
import { LICENSE_FLOWS } from "~/e2e/data/license.flows"
import { NEWSLETTER_FLOWS } from "~/e2e/data/newsletter.flows"
import { PAGE_BUILDER_FLOWS } from "~/e2e/data/page-builder.flows"
import { PAYMENTS_FLOWS } from "~/e2e/data/payments.flows"
import { POST_EDITOR_FLOWS } from "~/e2e/data/post-editor.flows"
import { PRODUCTS_FLOWS } from "~/e2e/data/products.flows"
import { TEAM_FLOWS } from "~/e2e/data/team.flows"
import type { E2e } from "~/e2e/e2e.types"

export const FLOWS: readonly E2e["flow"][] = [
  ...AFFILIATES_FLOWS,
  ...ANALYTICS_FLOWS,
  ...AUTH_ADMIN_FLOWS,
  ...AUTH_FLOWS,
  ...AUTH_WORKSPACE_FLOWS,
  ...BILLING_FLOWS,
  ...CATALOGUE_FLOWS,
  ...CONTENT_FLOWS,
  ...CORE_FLOWS,
  ...COURSES_ADMIN_FLOWS,
  ...COURSES_FLOWS,
  ...LEGAL_FLOWS,
  ...LICENSE_FLOWS,
  ...NEWSLETTER_FLOWS,
  ...PAGE_BUILDER_FLOWS,
  ...PAYMENTS_FLOWS,
  ...POST_EDITOR_FLOWS,
  ...PRODUCTS_FLOWS,
  ...TEAM_FLOWS,
]
