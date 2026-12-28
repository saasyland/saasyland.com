import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import type { E2e } from "~/e2e/e2e.types"

export const AUTH_PAGES = [
  { path: "/auth/sign-in" },
  { path: "/auth/sign-up" },
  { path: "/auth/forgot-password" },
  { path: "/admin", role: AUTH.ROLE.ADMIN },
  { path: "/admin/settings", role: AUTH.ROLE.ADMIN },
  { path: "/admin/users/all", role: AUTH.ROLE.ADMIN },
  { path: `/admin/users/${TEST_CUSTOMER.id}`, role: AUTH.ROLE.ADMIN },
  { path: "/app/settings", role: AUTH.ROLE.CUSTOMER },
] as const satisfies readonly E2e["page"][]
