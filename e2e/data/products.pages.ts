import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import type { E2e } from "~/e2e/e2e.types"

export const PRODUCTS_PAGES = [
  { path: "/admin/discounts", role: AUTH.ROLE.ADMIN },
  { path: "/admin/products", role: AUTH.ROLE.ADMIN },
] as const satisfies readonly E2e["page"][]
