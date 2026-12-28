import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { TEST_BUYER_ORDERS } from "~/e2e/data/payments"
import type { E2e } from "~/e2e/e2e.types"
import { ROUTES } from "~/src/routes"

const [paidOrder] = TEST_BUYER_ORDERS

export const PAYMENTS_PAGES = [
  { path: ROUTES.ADMIN.ORDERS.INDEX, role: AUTH.ROLE.ADMIN },
  { path: `/admin/orders/${paidOrder.id}`, role: AUTH.ROLE.ADMIN },
  { path: ROUTES.ADMIN.USERS.CUSTOMERS, role: AUTH.ROLE.ADMIN },
] as const satisfies readonly E2e["page"][]
