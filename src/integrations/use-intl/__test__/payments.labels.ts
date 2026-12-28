import { POLAR } from "~/src/integrations/polar/polar.constants"

import { ORDER } from "~/src/modules/order/order.constants"

export const PAYMENTS_LABELS = [
  { keys: POLAR.DISPUTE.STATUSES, labels: "pages.admin.orders.detail.disputes.status" },
  { keys: ORDER.DISPUTE_DETAILS, labels: "pages.admin.orders.detail.disputes.fields" },
]
