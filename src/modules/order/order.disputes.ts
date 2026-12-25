import "@tanstack/react-start/server-only"

import type { models } from "@polar-sh/sdk/2026-10"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_DISPUTE_NEWEST_FIRST } from "~/src/integrations/polar/polar.constants"

export const orderDisputes = async (orderId: string): Promise<readonly models.Dispute[]> => {
  const { items } = await polar.disputes.list({ order_id: orderId, sorting: [POLAR_DISPUTE_NEWEST_FIRST] })

  return items
}
