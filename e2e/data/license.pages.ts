import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { LICENSE } from "~/src/modules/license/license.constants"

import { TEST_CHECKOUT_ID } from "~/e2e/data/licenses"
import type { E2e } from "~/e2e/e2e.types"
import { ROUTES } from "~/src/routes"

export const LICENSE_PAGES = [
  { path: ROUTES.APP.INDEX, role: AUTH.ROLE.CUSTOMER },
  { path: ROUTES.APP.LICENSE, role: AUTH.ROLE.CUSTOMER },
  { path: `/app?tier=${LICENSE.TIER.COMPLETE}`, role: AUTH.ROLE.CUSTOMER },
  { path: `/app/license?tier=${LICENSE.TIER.CORE}`, role: AUTH.ROLE.CUSTOMER },
  { path: `/app?checkoutId=${TEST_CHECKOUT_ID}`, role: AUTH.ROLE.CUSTOMER },
  { path: ROUTES.WITHDRAWAL },
  { path: ROUTES.OPEN_SOURCE },
  { path: ROUTES.TANSTACK_START },
] as const satisfies readonly E2e["page"][]
