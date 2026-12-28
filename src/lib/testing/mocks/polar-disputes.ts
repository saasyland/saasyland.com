import type { models } from "@polar-sh/sdk/2026-10"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Testing } from "~/src/modules/_core/types/testing"
import { polarDoubleZodSchemas } from "~/src/modules/_core/zod/polar-double"

import { readsQuery, respondPage } from "~/src/lib/testing/mocks/polar-http"

export const POLAR_DISPUTES_API = {
  DISPUTES: "/v1/disputes/",
} as const

const DISPUTE_REASON = "fraudulent"
const RESOLVED_DISPUTE_STATUSES: ReadonlySet<models.DisputeStatus> = new Set([POLAR.DISPUTE.STATUS.WON, POLAR.DISPUTE.STATUS.LOST])
const CLOSED_DISPUTE_STATUSES: ReadonlySet<models.DisputeStatus> = new Set([POLAR.DISPUTE.STATUS.PREVENTED, ...RESOLVED_DISPUTE_STATUSES])

const disputes = new Map<string, models.Dispute>()

export const seedPolarDispute = ({
  customer,
  fields,
  order,
  status,
}: {
  readonly customer: models.Dispute["customer"]
  readonly fields: Partial<models.Dispute>
  readonly order: models.Order
  readonly status: models.DisputeStatus
}): models.Dispute => {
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

const listDisputes = readsQuery({
  answer: ({ data: { limit, order_id: orderId, page } }) => {
    const items = [...disputes.values()]
      .filter((dispute) => dispute.order_id === orderId)
      .toSorted((first, second) => second.created_at.localeCompare(first.created_at))

    return respondPage({ items, limit, page })
  },

  schema: polarDoubleZodSchemas.disputesQuery,
})

export const POLAR_DISPUTE_ENDPOINTS: readonly Testing["endpoint"][] = [
  {
    method: HTTP.METHOD.GET,
    pattern: new URLPattern({ pathname: POLAR_DISPUTES_API.DISPUTES }),
    respond: listDisputes,
    scope: POLAR.SCOPE.DISPUTES,
  },
]
