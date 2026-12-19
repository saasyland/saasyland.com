import { ANALYTICS_PAGES } from "~/e2e/data/analytics.pages"
import { AUTH_PAGES } from "~/e2e/data/auth.pages"
import { BILLING_PAGES } from "~/e2e/data/billing.pages"
import { CATALOGUE_PAGES } from "~/e2e/data/catalogue.pages"
import { CONTENT_PAGES } from "~/e2e/data/content.pages"
import { COURSES_PAGES } from "~/e2e/data/courses.pages"
import { LEGAL_PAGES } from "~/e2e/data/legal.pages"
import { LICENSE_PAGES } from "~/e2e/data/license.pages"
import { NEWSLETTER_PAGES } from "~/e2e/data/newsletter.pages"
import { PAYMENTS_PAGES } from "~/e2e/data/payments.pages"
import { POST_EDITOR_PAGES } from "~/e2e/data/post-editor.pages"
import { PRODUCTS_PAGES } from "~/e2e/data/products.pages"

export interface PageEntry {
  readonly heading?: string
  readonly path: string
  readonly role?: string
}

const ENTRIES: readonly PageEntry[] = [
  { path: "/" },
  { path: "/pl-PL" },
  ...ANALYTICS_PAGES,
  ...AUTH_PAGES,
  ...BILLING_PAGES,
  ...CATALOGUE_PAGES,
  ...CONTENT_PAGES,
  ...COURSES_PAGES,
  ...LEGAL_PAGES,
  ...LICENSE_PAGES,
  ...NEWSLETTER_PAGES,
  ...PAYMENTS_PAGES,
  ...POST_EDITOR_PAGES,
  ...PRODUCTS_PAGES,
]

export const PUBLIC_PAGES = ENTRIES.filter(({ role = "" }) => role.length === 0).map(({ path }) => path)

export const workspacePages = (role: string): readonly PageEntry[] => ENTRIES.filter((entry) => entry.role === role)
