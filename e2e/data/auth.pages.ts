import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import type { E2e } from "~/e2e/e2e.types"
import { ROUTES } from "~/src/routes"

export const AUTH_PAGES = [
  { path: ROUTES.AUTH.SIGN_IN },
  { path: ROUTES.AUTH.SIGN_UP },
  { path: ROUTES.AUTH.FORGOT_PASSWORD },
  { path: ROUTES.AUTH.RESET_PASSWORD },
  { path: ROUTES.AUTH.TWO_FACTOR },
  { path: ROUTES.AUTH.VERIFY_EMAIL },
  { path: ROUTES.ADMIN.INDEX, role: AUTH.ROLE.ADMIN },
  { path: ROUTES.ADMIN.SETTINGS, role: AUTH.ROLE.ADMIN },
  { path: ROUTES.ADMIN.USERS.ALL, role: AUTH.ROLE.ADMIN },
  { path: ROUTES.ADMIN.USERS.AUDIT_LOG, role: AUTH.ROLE.ADMIN },
  { path: `/admin/users/${TEST_CUSTOMER.id}`, role: AUTH.ROLE.ADMIN },
  { path: ROUTES.APP.SETTINGS.INDEX, role: AUTH.ROLE.CUSTOMER },
] as const satisfies readonly E2e["page"][]
