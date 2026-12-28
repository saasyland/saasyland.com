import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import type { Subscription } from "~/src/modules/subscription/subscription.types"

export const subscriptionRow = (overrides: Partial<Subscription["insert"]> = {}): Subscription["insert"] => ({
  amount: 2900,
  cancelAtPeriodEnd: false,
  changedAt: new Date("2026-11-16T10:05:00.000Z"),
  currency: DEFAULT_CURRENCY.CODE.toLowerCase(),
  currentPeriodEnd: new Date("2026-12-16T10:00:00.000Z"),
  customerId: crypto.randomUUID(),
  endedAt: null,
  id: crypto.randomUUID(),
  productId: crypto.randomUUID(),
  productName: "Monthly plan",
  recurringInterval: POLAR.RECURRING_INTERVAL.MONTH,
  recurringIntervalCount: 1,
  startedAt: new Date("2026-11-16T10:00:00.000Z"),
  status: POLAR.SUBSCRIPTION_STATUS.ACTIVE,
  userId: null,
  ...overrides,
})
