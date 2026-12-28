import type { models } from "@polar-sh/sdk/2026-10"
import { describe, expect, expectTypeOf, it } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { SUBSCRIPTION } from "~/src/modules/subscription/subscription.constants"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

describe("the subscription statuses", () => {
  it("stores every subscription status the Polar SDK names, each once", () => {
    expectTypeOf<(typeof SUBSCRIPTION.STATUSES)[number]>().toEqualTypeOf<models.SubscriptionStatus>()
    expectTypeOf<(typeof POLAR.SUBSCRIPTION_STATUS)[keyof typeof POLAR.SUBSCRIPTION_STATUS]>().toEqualTypeOf<models.SubscriptionStatus>()

    expect(new Set(SUBSCRIPTION.STATUSES).size).toBe(SUBSCRIPTION.STATUSES.length)
    expect(SUBSCRIPTION.STATUSES.toSorted(codeUnitOrder)).toStrictEqual(Object.values(POLAR.SUBSCRIPTION_STATUS).toSorted(codeUnitOrder))
  })

  it("stores every recurring interval the Polar SDK names, each once", () => {
    expectTypeOf<(typeof SUBSCRIPTION.RECURRING_INTERVALS)[number]>().toEqualTypeOf<models.RecurringInterval>()
    expectTypeOf<(typeof POLAR.RECURRING_INTERVAL)[keyof typeof POLAR.RECURRING_INTERVAL]>().toEqualTypeOf<models.RecurringInterval>()

    expect(new Set(SUBSCRIPTION.RECURRING_INTERVALS).size).toBe(SUBSCRIPTION.RECURRING_INTERVALS.length)
    expect(SUBSCRIPTION.RECURRING_INTERVALS.toSorted(codeUnitOrder)).toStrictEqual(
      Object.values(POLAR.RECURRING_INTERVAL).toSorted(codeUnitOrder),
    )
  })
})
