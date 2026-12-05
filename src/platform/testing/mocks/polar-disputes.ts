import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { type Endpoint, MAX_PAGE_SIZE, invalid, respond } from "~/src/platform/testing/mocks/polar-http"

import { POLAR_DISPUTE_NEWEST_FIRST, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

export const POLAR_DISPUTES_API = {
  DISPUTES: "/v1/disputes/",
} as const

const disputes = new Map<string, models.Dispute>()

export const seedPolarDispute = (dispute: models.Dispute): void => {
  disputes.set(dispute.id, dispute)
}

export const resetPolarDisputes = (): void => {
  disputes.clear()
}

const disputesQuerySchema = zod.strictObject({
  limit: zod.coerce.number().int().min(1).max(MAX_PAGE_SIZE),
  order_id: zod.string().min(1),
  page: zod.coerce.number().int().min(1),
  sorting: zod.literal(POLAR_DISPUTE_NEWEST_FIRST),
})

const listDisputes = (request: Request) => {
  const query = disputesQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!query.success) {
    return invalid("query", zod.prettifyError(query.error))
  }
  const { limit, order_id: orderId, page } = query.data
  const items = [...disputes.values()]
    .filter((dispute) => dispute.order_id === orderId)
    .toSorted((first, second) => second.created_at.localeCompare(first.created_at))
  return respond(HTTP_STATUS.OK, {
    items: items.slice((page - 1) * limit, page * limit),
    pagination: { max_page: Math.max(1, Math.ceil(items.length / limit)), total_count: items.length },
  } satisfies models.ListResourceDispute)
}

export const POLAR_DISPUTE_ENDPOINTS: readonly Endpoint[] = [
  { method: "GET", pattern: new URLPattern({ pathname: POLAR_DISPUTES_API.DISPUTES }), respond: listDisputes, scope: POLAR_SCOPE.DISPUTES },
]
