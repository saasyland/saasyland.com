import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import type { Order } from "~/src/modules/order/order.types"

export const TAXED_ORDER = {
  PARTLY_REFUNDED: {
    refundedAmount: 4000,
    refundedTaxAmount: 920,
    status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
    totalAmount: 12_300,
  },
  REFUNDED: { refundedAmount: 10_000, refundedTaxAmount: 2300, status: POLAR.ORDER_STATUS.REFUNDED, totalAmount: 12_300 },
} as const

export const orderRow = (overrides: Partial<Order["insert"]> = {}): Order["insert"] => ({
  changedAt: new Date("2026-11-16T10:05:00.000Z"),
  checkoutId: null,
  currency: DEFAULT_CURRENCY.CODE.toLowerCase(),
  customerId: crypto.randomUUID(),
  description: "Complete",
  id: crypto.randomUUID(),
  invoiceNumber: "SAASY-0001",
  placedAt: new Date("2026-11-16T10:00:00.000Z"),
  productId: crypto.randomUUID(),
  refundedAmount: 0,
  status: POLAR.ORDER_STATUS.PAID,
  subscriptionId: null,
  totalAmount: 19_900,
  userId: null,
  ...overrides,
})
