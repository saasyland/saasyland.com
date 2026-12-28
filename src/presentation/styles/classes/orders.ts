import { POLAR } from "~/src/integrations/polar/polar.constants"

import type { Order } from "~/src/modules/order/order.types"

import type { BadgeVariant } from "~/src/presentation/components/shadcn/badge"

export const ORDER_STATUS_BADGES: Record<Order["select"]["status"], BadgeVariant> = {
  [POLAR.ORDER_STATUS.DRAFT]: "neutral",
  [POLAR.ORDER_STATUS.PAID]: "accent",
  [POLAR.ORDER_STATUS.PARTIALLY_REFUNDED]: "warning",
  [POLAR.ORDER_STATUS.PENDING]: "warning",
  [POLAR.ORDER_STATUS.REFUNDED]: "destructive",
  [POLAR.ORDER_STATUS.VOID]: "neutral",
}
