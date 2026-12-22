import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from "vite-plus/test"

import { insertEach } from "~/src/platform/testing/lib/d1"
import { present } from "~/src/platform/testing/lib/present"
import { executeQuery } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { TIME_BUCKET, TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { orderRow } from "~/src/modules/order/__test__/fixtures/order"
import { ORDER_QUERY_KEYS } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

const NOW = new Date("2026-11-20T15:00:00.000Z")
const ADMIN_ID = "01900000-0000-7000-8000-000000000031"

const paid = ([id, placedAt, currency, totalAmount]: readonly [string, string, string, number]) =>
  orderRow({ currency, id, placedAt: new Date(placedAt), totalAmount })

const ORDERS = [
  paid(["ord_today", "2026-11-20T09:00:00.000Z", "usd", 19_900]),
  {
    ...paid(["ord_partly_refunded", "2026-11-18T10:00:00.000Z", "USD", 9900]),
    refundedAmount: 4900,
    status: POLAR_ORDER_STATUS.PARTIALLY_REFUNDED,
  },
  { ...paid(["ord_refunded", "2026-11-18T11:00:00.000Z", "usd", 9900]), refundedAmount: 9900, status: POLAR_ORDER_STATUS.REFUNDED },
  paid(["ord_euro", "2026-11-01T08:00:00.000Z", "eur", 71_920]),
  paid(["ord_first_day", "2026-10-22T00:00:00.000Z", "eur", 1000]),
  paid(["ord_day_before", "2026-10-21T23:59:59.999Z", "eur", 5000]),
  paid(["ord_yen", "2026-10-01T08:00:00.000Z", "jpy", 37_000]),
  paid(["ord_last_year", "2025-11-30T23:00:00.000Z", "usd", 50_000]),
  { ...paid(["ord_pending", "2026-11-19T08:00:00.000Z", "usd", 70_000]), status: POLAR_ORDER_STATUS.PENDING },
  { ...paid(["ord_draft", "2026-11-19T08:00:00.000Z", "usd", 70_000]), status: POLAR_ORDER_STATUS.DRAFT },
  { ...paid(["ord_void", "2026-11-19T08:00:00.000Z", "usd", 70_000]), status: POLAR_ORDER_STATUS.VOID },
]

const valueOn = ({
  points,
  start,
}: {
  readonly points: readonly { readonly start: Date; readonly value: number }[]
  readonly start: string
}): number | undefined => points.find((point) => point.start.toISOString() === start)?.value

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
  await db.delete(order)
  await insertEach({ rows: ORDERS, table: order })
  signInAs({ role: ROLE_CODES.ADMIN, userId: ADMIN_ID })
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("get-revenue", () => {
  it("starts its query key with the module's prefix and keeps the type of each part", () => {
    const { queryKey } = revenueQuery()

    expectTypeOf(queryKey).items.not.toBeUnknown()

    expect(queryKey.slice(0, ORDER_QUERY_KEYS.REVENUE.length)).toStrictEqual(ORDER_QUERY_KEYS.REVENUE)
  })

  it("totals the last 30 days per currency, subtracting each refund from the order it refunds", async () => {
    const { bucket, currencies } = await executeQuery(revenueQuery({ period: TIME_RANGE.LAST_30_DAYS }))

    expect(bucket).toBe(TIME_BUCKET.DAY)
    expect(currencies.map(({ currency, gross, net, orders, refunded }) => ({ currency, gross, net, orders, refunded }))).toStrictEqual([
      { currency: "USD", gross: 397, net: 249, orders: 3, refunded: 148 },
      { currency: "EUR", gross: 729.2, net: 729.2, orders: 2, refunded: 0 },
      { currency: "JPY", gross: 0, net: 0, orders: 0, refunded: 0 },
    ])
  })

  it("totals the 30 days before the period per currency, so each figure has a comparison", async () => {
    const { currencies } = await executeQuery(revenueQuery({ period: TIME_RANGE.LAST_30_DAYS }))
    const [usd, eur, jpy] = currencies

    expect(currencies.map(({ currency, previous }) => [currency, previous.net, previous.orders])).toStrictEqual([
      ["USD", 0, 0],
      ["EUR", 50, 1],
      ["JPY", 37_000, 1],
    ])
    expect(eur?.previous.points).toHaveLength(30)

    const [firstPreviousPoint] = present(eur).previous.points

    expect(firstPreviousPoint?.start).toStrictEqual(new Date("2026-09-22T00:00:00.000Z"))
    expect(valueOn({ points: present(eur?.previous.points), start: "2026-10-21T00:00:00.000Z" })).toBe(50)
    expect(valueOn({ points: present(jpy?.previous.points), start: "2026-10-01T00:00:00.000Z" })).toBe(37_000)
    expect(new Set(usd?.previous.points.map(({ value }) => value))).toStrictEqual(new Set([0]))
  })

  it("draws one point per UTC day, with the days without orders at zero", async () => {
    const { currencies } = await executeQuery(revenueQuery())
    const [usd, eur] = currencies

    expect(usd?.points).toHaveLength(30)

    const [firstPoint] = present(usd).points
    const [lastPoint] = present(usd).points.toReversed()

    expect(firstPoint?.start).toStrictEqual(new Date("2026-10-22T00:00:00.000Z"))
    expect(lastPoint?.start).toStrictEqual(new Date("2026-11-20T00:00:00.000Z"))
    expect(valueOn({ points: present(usd?.points), start: "2026-11-20T00:00:00.000Z" })).toBe(199)
    expect(valueOn({ points: present(usd?.points), start: "2026-11-18T00:00:00.000Z" })).toBe(50)
    expect(valueOn({ points: present(usd?.points), start: "2026-11-19T00:00:00.000Z" })).toBe(0)
    expect(valueOn({ points: present(eur?.points), start: "2026-10-22T00:00:00.000Z" })).toBe(10)
    expect(valueOn({ points: present(eur?.points), start: "2026-11-01T00:00:00.000Z" })).toBeCloseTo(719.2)
  })

  it("keeps only the last 7 days and the 7 before them when asked", async () => {
    const { currencies } = await executeQuery(revenueQuery({ period: TIME_RANGE.LAST_7_DAYS }))

    expect(currencies.map(({ currency, net, previous }) => [currency, net, previous.net])).toStrictEqual([["USD", 249, 0]])

    const [usd] = currencies

    expect(usd?.points.map(({ start }) => start.toISOString().slice(0, 10))).toStrictEqual([
      "2026-11-14",
      "2026-11-15",
      "2026-11-16",
      "2026-11-17",
      "2026-11-18",
      "2026-11-19",
      "2026-11-20",
    ])
  })

  it("counts the last 90 UTC days by the day and leaves out older orders", async () => {
    const { bucket, currencies } = await executeQuery(revenueQuery({ period: TIME_RANGE.LAST_90_DAYS }))

    expect(bucket).toBe(TIME_BUCKET.DAY)
    expect(currencies.map(({ currency, net, orders }) => [currency, net, orders])).toStrictEqual([
      ["EUR", 779.2, 3],
      ["USD", 249, 3],
      ["JPY", 37_000, 1],
    ])

    const [eur] = currencies

    expect(eur?.points).toHaveLength(90)

    const [firstPoint] = present(eur).points

    expect(firstPoint?.start).toStrictEqual(new Date("2026-08-23T00:00:00.000Z"))
    expect(eur?.previous.orders).toBe(0)
  })

  it("answers no currencies when no order was paid in the period", async () => {
    await db.delete(order)

    await expect(executeQuery(revenueQuery())).resolves.toStrictEqual({ bucket: TIME_BUCKET.DAY, currencies: [] })
  })

  it("reads the last 30 days when no period is given", async () => {
    const { currencies } = await executeQuery(revenueQuery({ period: undefined }))

    expect(currencies.map(({ currency }) => currency)).toStrictEqual(["USD", "EUR", "JPY"])
  })

  it("rejects a caller without the permission to read orders", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER, userId: ADMIN_ID }))

    await expect(executeQuery(revenueQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(revenueQuery())).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED })
  })
})
