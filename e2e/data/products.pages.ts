import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import type { PageEntry } from "~/e2e/data/pages"

export const PRODUCTS_PAGES = [
  { path: "/admin/discounts", role: ROLE_CODES.ADMIN },
  { path: "/admin/products", role: ROLE_CODES.ADMIN },
] as const satisfies readonly PageEntry[]
