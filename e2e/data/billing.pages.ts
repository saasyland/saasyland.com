import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import type { E2e } from "~/e2e/e2e.types"

export const BILLING_PAGES = [{ path: "/app/billing", role: AUTH.ROLE.CUSTOMER }] as const satisfies readonly E2e["page"][]
