import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import type { E2e } from "~/e2e/e2e.types"
import { ROUTES } from "~/src/routes"

export const NEWSLETTER_PAGES = [
  { path: ROUTES.NEWSLETTER.CONFIRM },
  { path: ROUTES.NEWSLETTER.UNSUBSCRIBE },
  { path: ROUTES.ADMIN.NEWSLETTER.INDEX, role: AUTH.ROLE.ADMIN },
  { path: ROUTES.ADMIN.NEWSLETTER.ISSUES, role: AUTH.ROLE.ADMIN },
  { path: ROUTES.ADMIN.NEWSLETTER.COMPOSE, role: AUTH.ROLE.ADMIN },
] as const satisfies readonly E2e["page"][]
