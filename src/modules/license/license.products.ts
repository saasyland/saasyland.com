import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { LICENSE_TIER, type LicenseTier } from "~/src/modules/license/license.constants"

export const POLAR_PRODUCT_IDS = {
  [LICENSE_TIER.AGENCY]: env.POLAR_PRODUCT_ID_AGENCY,
  [LICENSE_TIER.COMPLETE]: env.POLAR_PRODUCT_ID_COMPLETE,
  [LICENSE_TIER.CORE]: env.POLAR_PRODUCT_ID_CORE,
} as const satisfies Record<LicenseTier, string>
