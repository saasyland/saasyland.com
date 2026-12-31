import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { TAXED_ORDER, orderRow } from "~/src/modules/order/__test__/fixtures/order"
import { ORDER } from "~/src/modules/order/order.constants"
import { order } from "~/src/modules/order/order.schema"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

import { insertEach } from "~/src/lib/testing/lib/d1"
import { present } from "~/src/lib/testing/lib/present"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const NOW = new Date("2026-11-20T15:00:00.000Z")
const ADMIN_ID = "01900000-0000-7000-8000-000000000031"

const paid = ([id, placedAt, currency, totalAmount]: readonly [string, string, string, number]) =>
  orderRow({ currency, id, placedAt: new Date(placedAt), totalAmount })

const ORDERS = [
  paid(["ord_today", "2026-11-20T09:00:00.000Z", POLAR.PRICE.CURRENCY, 19_900]),
  {
    ...paid(["ord_partly_refunded", "2026-11-18T10:00:00.000Z", DEFAULT_CURRENCY.CODE, 9900]),
    refundedAmount: 4900,
    status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
  },
  {
    ...paid(["ord_refunded", "2026-11-18T11:00:00.000Z", POLAR.PRICE.CURRENCY, 9900]),
    refundedAmount: 9900,
    status: POLAR.ORDER_STATUS.REFUNDED,
  },
  paid(["ord_euro", "2026-11-01T08:00:00.000Z", TESTING.POLAR_CURRENCY.EURO, 71_920]),
  paid(["ord_first_day", "2026-10-22T00:00:00.000Z", TESTING.POLAR_CURRENCY.EURO, 1000]),
  paid(["ord_day_before", "2026-10-21T23:59:59.999Z", TESTING.POLAR_CURRENCY.EURO, 5000]),
  paid(["ord_yen", "2026-10-01T08:00:00.000Z", "jpy", 37_000]),
  paid(["ord_last_year", "2025-11-30T23:00:00.000Z", POLAR.PRICE.CURRENCY, 50_000]),
  { ...paid(["ord_pending", "2026-11-19T08:00:00.000Z", POLAR.PRICE.CURRENCY, 70_000]), status: POLAR.ORDER_STATUS.PENDING },
  { ...paid(["ord_draft", "2026-11-19T08:00:00.000Z", POLAR.PRICE.CURRENCY, 70_000]), status: POLAR.ORDER_STATUS.DRAFT },
  { ...paid(["ord_void", "2026-11-19T08:00:00.000Z", POLAR.PRICE.CURRENCY, 70_000]), status: POLAR.ORDER_STATUS.VOID },
]

const TAXED_ORDERS = [
  orderRow({ ...TAXED_ORDER.REFUNDED, placedAt: new Date("2026-11-18T09:00:00.000Z") }),
  orderRow({ ...TAXED_ORDER.PARTLY_REFUNDED, placedAt: new Date("2026-11-19T09:00:00.000Z") }),
  orderRow({ ...TAXED_ORDER.REFUNDED, placedAt: new Date("2026-11-10T09:00:00.000Z") }),
]

const valueOn = ({
  points,
  start,
}: {
  readonly points: readonly { readonly start: string; readonly value: number }[]
  readonly start: string
}): number | undefined => points.find((point) => point.start === start)?.value

beforeEach(async () => {
  vi.setSystemTime(NOW)
  await db.delete(order)
  await insertEach({ rows: ORDERS, table: order })
  signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })
})

describe("getRevenue", () => {
  it("starts its query key with the module's prefix and keeps the type of each part", () => {
    const { queryKey } = revenueQuery()

    expectTypeOf(queryKey).items.not.toBeUnknown()

    expect(queryKey.slice(0, ORDER.QUERY_KEYS.REVENUE.length)).toStrictEqual(ORDER.QUERY_KEYS.REVENUE)
  })

  it("totals the last 30 days per currency, subtracting each refund from the order it refunds", async () => {
    const { bucket, currencies } = await executeQuery(revenueQuery({ period: TIME_SERIES.RANGE.LAST_30_DAYS }))

    expect(bucket).toBe(TIME_SERIES.BUCKET.DAY)
    expect(currencies.map(({ currency, gross, net, orders, refunded }) => ({ currency, gross, net, orders, refunded }))).toStrictEqual([
      { currency: DEFAULT_CURRENCY.CODE, gross: 397, net: 249, orders: 3, refunded: 148 },
      { currency: TESTING.CURRENCY.EURO, gross: 729.2, net: 729.2, orders: 2, refunded: 0 },
      { currency: TESTING.CURRENCY.YEN, gross: 0, net: 0, orders: 0, refunded: 0 },
    ])
  })

  it("counts the refunded tax with the refund, so a fully refunded order adds nothing and a partly refunded one what is left", async () => {
    await db.delete(order)
    await insertEach({ rows: TAXED_ORDERS, table: order })

    const { currencies } = await executeQuery(revenueQuery({ period: TIME_SERIES.RANGE.LAST_7_DAYS }))
    const [usd] = currencies

    expect(currencies.map(({ net, previous, refunded }) => ({ net, previous: previous.net, refunded }))).toStrictEqual([
      { net: 73.8, previous: 0, refunded: 172.2 },
    ])
    expect(valueOn({ points: present(usd?.points), start: "2026-11-18" })).toBe(0)
    expect(valueOn({ points: present(usd?.points), start: "2026-11-19" })).toBeCloseTo(73.8)
    expect(valueOn({ points: present(usd?.previous.points), start: "2026-11-10" })).toBe(0)
  })

  it("totals the 30 days before the period per currency, so each figure has a comparison", async () => {
    const { currencies } = await executeQuery(revenueQuery({ period: TIME_SERIES.RANGE.LAST_30_DAYS }))
    const [usd, eur, jpy] = currencies

    expect(currencies.map(({ currency, previous }) => [currency, previous.net, previous.orders])).toStrictEqual([
      [DEFAULT_CURRENCY.CODE, 0, 0],
      [TESTING.CURRENCY.EURO, 50, 1],
      [TESTING.CURRENCY.YEN, 37_000, 1],
    ])
    expect(eur?.previous.points).toHaveLength(30)
    expect(eur?.previous.points.at(0)?.start).toBe("2026-09-22")
    expect(valueOn({ points: present(eur?.previous.points), start: "2026-10-21" })).toBe(50)
    expect(valueOn({ points: present(jpy?.previous.points), start: "2026-10-01" })).toBe(37_000)
    expect(new Set(usd?.previous.points.map(({ value }) => value))).toStrictEqual(new Set([0]))
  })

  it("draws one point per UTC day, with the days without orders at zero", async () => {
    const { currencies } = await executeQuery(revenueQuery())
    const [usd, eur] = currencies

    expect(usd?.points).toHaveLength(30)
    expect(usd?.points.at(0)?.start).toBe("2026-10-22")
    expect(usd?.points.at(-1)?.start).toBe("2026-11-20")
    expect(valueOn({ points: present(usd?.points), start: "2026-11-20" })).toBe(199)
    expect(valueOn({ points: present(usd?.points), start: "2026-11-18" })).toBe(50)
    expect(valueOn({ points: present(usd?.points), start: "2026-11-19" })).toBe(0)
    expect(valueOn({ points: present(eur?.points), start: "2026-10-22" })).toBe(10)
    expect(valueOn({ points: present(eur?.points), start: "2026-11-01" })).toBeCloseTo(719.2)
  })

  it("keeps only the last 7 days and the 7 before them when asked", async () => {
    const { currencies } = await executeQuery(revenueQuery({ period: TIME_SERIES.RANGE.LAST_7_DAYS }))

    expect(currencies.map(({ currency, net, previous }) => [currency, net, previous.net])).toStrictEqual([[DEFAULT_CURRENCY.CODE, 249, 0]])
    expect(currencies[0]?.points.map(({ start }) => start)).toStrictEqual([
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
    const { bucket, currencies } = await executeQuery(revenueQuery({ period: TIME_SERIES.RANGE.LAST_90_DAYS }))

    expect(bucket).toBe(TIME_SERIES.BUCKET.DAY)
    expect(currencies.map(({ currency, net, orders }) => [currency, net, orders])).toStrictEqual([
      [TESTING.CURRENCY.EURO, 779.2, 3],
      [DEFAULT_CURRENCY.CODE, 249, 3],
      [TESTING.CURRENCY.YEN, 37_000, 1],
    ])

    const [eur] = currencies

    expect(eur?.points).toHaveLength(90)
    expect(eur?.points.at(0)?.start).toBe("2026-08-23")
    expect(eur?.previous.orders).toBe(0)
  })

  it("answers no currencies when no order was paid in the period", async () => {
    await db.delete(order)

    await expect(executeQuery(revenueQuery())).resolves.toStrictEqual({ bucket: TIME_SERIES.BUCKET.DAY, currencies: [] })
  })

  it("reads the last 30 days when no period is given", async () => {
    const { currencies } = await executeQuery(revenueQuery({ period: undefined }))

    expect(currencies.map(({ currency }) => currency)).toStrictEqual([DEFAULT_CURRENCY.CODE, TESTING.CURRENCY.EURO, TESTING.CURRENCY.YEN])
  })

  it("rejects a caller without the permission to read orders", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: ADMIN_ID, role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(revenueQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(revenueQuery())).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})
