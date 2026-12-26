import { describe, expect, it } from "vite-plus/test"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { TIME_BUCKET } from "~/src/modules/_core/constants/time-series"
import { netRevenueTrend, paidOrdersTrend } from "~/src/modules/order/order.revenue-trends"
import type { Order } from "~/src/modules/order/order.types"

const EURO: Order["currencyRevenue"] = {
  currency: "EUR",
  gross: 320,
  net: 300,
  orders: 3,
  points: [],
  previous: { net: 200, orders: 4, points: [] },
  refunded: 20,
}

const DOLLAR: Order["currencyRevenue"] = { ...EURO, currency: DEFAULT_CURRENCY_CODE, net: 50, orders: 1 }

describe("the revenue figures of the dashboard", () => {
  it("takes the net revenue of the currency that sold most, in that currency", () => {
    expect(netRevenueTrend({ bucket: TIME_BUCKET.DAY, currencies: [EURO, DOLLAR] })).toStrictEqual({
      current: EURO.net,
      numberFormat: { currency: EURO.currency, style: "currency" },
      previous: EURO.previous.net,
    })
  })

  it("is zero in the store's currency when nothing sold", () => {
    expect(netRevenueTrend({ bucket: TIME_BUCKET.DAY, currencies: [] })).toStrictEqual({
      current: 0,
      numberFormat: { currency: DEFAULT_CURRENCY_CODE, style: "currency" },
      previous: 0,
    })
  })

  it("counts the paid orders of every currency", () => {
    expect(paidOrdersTrend({ bucket: TIME_BUCKET.DAY, currencies: [EURO, DOLLAR] })).toStrictEqual({ current: 4, previous: 8 })
  })
})
