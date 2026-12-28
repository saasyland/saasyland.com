import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import type { E2e } from "~/e2e/e2e.types"

export const ANALYTICS_PAGES = [{ path: "/admin/analytics", role: AUTH.ROLE.ADMIN }] as const satisfies readonly E2e["page"][]
