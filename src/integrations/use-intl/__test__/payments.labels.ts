import { POLAR_DISPUTE_STATUSES } from "~/src/integrations/polar/polar.constants"

import { ORDER_DISPUTE_DETAILS } from "~/src/presentation/components/custom/admin/payments/order-disputes"

export const PAYMENTS_LABELS = [
  { keys: POLAR_DISPUTE_STATUSES, labels: "pages.admin.orders.detail.disputes.status" },
  { keys: ORDER_DISPUTE_DETAILS, labels: "pages.admin.orders.detail.disputes.fields" },
]
