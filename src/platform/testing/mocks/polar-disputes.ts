import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { type Endpoint, MAX_PAGE_SIZE, readsQuery, respondPage } from "~/src/platform/testing/mocks/polar-http"

import { POLAR_DISPUTE_NEWEST_FIRST, POLAR_DISPUTE_STATUS, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { HTTP_METHOD } from "~/src/modules/_core/constants/api"

export const POLAR_DISPUTES_API = {
  DISPUTES: "/v1/disputes/",
} as const

const DISPUTE_REASON = "fraudulent"
const RESOLVED_DISPUTE_STATUSES: ReadonlySet<models.DisputeStatus> = new Set([POLAR_DISPUTE_STATUS.WON, POLAR_DISPUTE_STATUS.LOST])
const CLOSED_DISPUTE_STATUSES: ReadonlySet<models.DisputeStatus> = new Set([POLAR_DISPUTE_STATUS.PREVENTED, ...RESOLVED_DISPUTE_STATUSES])

const disputes = new Map<string, models.Dispute>()

interface DisputeSeed {
  readonly customer: models.Dispute["customer"]
  readonly fields: Partial<models.Dispute>
  readonly order: models.Order
  readonly status: models.DisputeStatus
}

export const seedPolarDispute = ({ customer, fields, order, status }: DisputeSeed): models.Dispute => {
  const dispute = {
    amount: order.net_amount,
    case_id: null,
    closed: CLOSED_DISPUTE_STATUSES.has(status),
    created_at: new Date().toISOString(),
    currency: order.currency,
    customer,
    evidence_due_by: null,
    id: crypto.randomUUID(),
    modified_at: null,
    order_id: order.id,
    past_due: false,
    payment_id: crypto.randomUUID(),
    reason: DISPUTE_REASON,
    resolved: RESOLVED_DISPUTE_STATUSES.has(status),
    status,
    tax_amount: order.tax_amount,
    ...fields,
  } satisfies models.Dispute
  disputes.set(dispute.id, dispute)

  return dispute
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

const listDisputes = readsQuery({
  answer: ({ data: { limit, order_id: orderId, page } }) => {
    const items = [...disputes.values()]
      .filter((dispute) => dispute.order_id === orderId)
      .toSorted((first, second) => second.created_at.localeCompare(first.created_at))

    return respondPage({ items, limit, page })
  },

  schema: disputesQuerySchema,
})

export const POLAR_DISPUTE_ENDPOINTS: readonly Endpoint[] = [
  {
    method: HTTP_METHOD.GET,
    pattern: new URLPattern({ pathname: POLAR_DISPUTES_API.DISPUTES }),
    respond: listDisputes,
    scope: POLAR_SCOPE.DISPUTES,
  },
]
