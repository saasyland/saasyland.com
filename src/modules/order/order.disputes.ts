import "@tanstack/react-start/server-only"

import { PolarClientError } from "@polar-sh/sdk"
import type { models } from "@polar-sh/sdk/2026-10"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_DISPUTE_NEWEST_FIRST } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

export const orderDisputes = async (orderId: string): Promise<readonly models.Dispute[]> => {
  const { items } = await polar.disputes.list({ order_id: orderId, sorting: [POLAR_DISPUTE_NEWEST_FIRST] })

  return items
}

export const lacksDisputesScope = (error: unknown): boolean =>
  error instanceof PolarClientError && error.statusCode === HTTP_STATUS.FORBIDDEN
