import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import type { PageEntry } from "~/e2e/data/pages"

export const BILLING_PAGES = [{ path: "/app/billing", role: ROLE_CODES.CUSTOMER }] as const satisfies readonly PageEntry[]
