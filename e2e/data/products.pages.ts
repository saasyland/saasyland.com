import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import type { E2e } from "~/e2e/e2e.types"
import { ROUTES } from "~/src/routes"

export const PRODUCTS_PAGES = [
  { path: ROUTES.ADMIN.DISCOUNTS, role: AUTH.ROLE.ADMIN },
  { path: ROUTES.ADMIN.PRODUCTS, role: AUTH.ROLE.ADMIN },
] as const satisfies readonly E2e["page"][]
