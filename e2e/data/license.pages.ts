import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { LICENSE } from "~/src/modules/license/license.constants"

import { TEST_CHECKOUT_ID } from "~/e2e/data/licenses"
import type { E2e } from "~/e2e/e2e.types"

export const LICENSE_PAGES = [
  { path: "/app", role: AUTH.ROLE.CUSTOMER },
  { path: "/app/license", role: AUTH.ROLE.CUSTOMER },
  { path: `/app?tier=${LICENSE.TIER.COMPLETE}`, role: AUTH.ROLE.CUSTOMER },
  { path: `/app/license?tier=${LICENSE.TIER.CORE}`, role: AUTH.ROLE.CUSTOMER },
  { path: `/app?checkoutId=${TEST_CHECKOUT_ID}`, role: AUTH.ROLE.CUSTOMER },
  { path: "/withdrawal" },
] as const satisfies readonly E2e["page"][]
