import type { models } from "@polar-sh/sdk/2026-10"
import { describe, expect, expectTypeOf, it } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { ORDER } from "~/src/modules/order/order.constants"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

describe("the order statuses", () => {
  it("stores every order status the Polar SDK names, each once", () => {
    expectTypeOf<(typeof ORDER.STATUSES)[number]>().toEqualTypeOf<models.OrderStatus>()
    expectTypeOf<(typeof POLAR.ORDER_STATUS)[keyof typeof POLAR.ORDER_STATUS]>().toEqualTypeOf<models.OrderStatus>()

    expect(new Set(ORDER.STATUSES).size).toBe(ORDER.STATUSES.length)
    expect(ORDER.STATUSES.toSorted(codeUnitOrder)).toStrictEqual(Object.values(POLAR.ORDER_STATUS).toSorted(codeUnitOrder))
  })
})
