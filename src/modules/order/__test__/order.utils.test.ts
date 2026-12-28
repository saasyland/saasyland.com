import { describe, expect, it } from "vite-plus/test"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { Order } from "~/src/modules/order/order.types"
import { netRevenueTrend, paidOrdersTrend } from "~/src/modules/order/order.utils"

const EURO: Order["currencyRevenue"] = {
  currency: TESTING.CURRENCY.EURO,
  gross: 320,
  net: 300,
  orders: 3,
  points: [],
  previous: { net: 200, orders: 4, points: [] },
  refunded: 20,
}

const DOLLAR: Order["currencyRevenue"] = { ...EURO, currency: DEFAULT_CURRENCY.CODE, net: 50, orders: 1 }

describe("the revenue figures of the dashboard", () => {
  it("takes the net revenue of the currency that sold most, in that currency", () => {
    expect(netRevenueTrend({ bucket: TIME_SERIES.BUCKET.DAY, currencies: [EURO, DOLLAR] })).toStrictEqual({
      currency: EURO.currency,
      current: EURO.net,
      previous: EURO.previous.net,
    })
  })

  it("is zero in the store's currency when nothing sold", () => {
    expect(netRevenueTrend({ bucket: TIME_SERIES.BUCKET.DAY, currencies: [] })).toStrictEqual({
      currency: DEFAULT_CURRENCY.CODE,
      current: 0,
      previous: 0,
    })
  })

  it("counts the paid orders of every currency", () => {
    expect(paidOrdersTrend({ bucket: TIME_SERIES.BUCKET.DAY, currencies: [EURO, DOLLAR] })).toStrictEqual({ current: 4, previous: 8 })
  })
})
