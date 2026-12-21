import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { TEST_CHECKOUT_ID } from "~/e2e/data/licenses"
import type { PageEntry } from "~/e2e/data/pages"

export const LICENSE_PAGES = [
  { path: "/app", role: ROLE_CODES.CUSTOMER },
  { path: "/app/license", role: ROLE_CODES.CUSTOMER },
  { path: `/app?tier=${LICENSE_TIER.COMPLETE}`, role: ROLE_CODES.CUSTOMER },
  { path: `/app/license?tier=${LICENSE_TIER.CORE}`, role: ROLE_CODES.CUSTOMER },
  { path: `/app?checkoutId=${TEST_CHECKOUT_ID}`, role: ROLE_CODES.CUSTOMER },
  { path: "/withdrawal" },
] as const satisfies readonly PageEntry[]
