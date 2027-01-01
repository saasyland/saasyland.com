import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { TAXED_ORDER, orderRow } from "~/src/modules/order/__test__/fixtures/order"
import {
  ADMIN_ID,
  BUYER_ID,
  ORDERS,
  ORDER_USERS,
  OTHER_BUYER_ID,
  PAID_CORE,
  PARTLY_REFUNDED_AGENCY,
} from "~/src/modules/order/__test__/fixtures/order-buyers"
import { order } from "~/src/modules/order/order.schema"
import { userOrdersQuery } from "~/src/modules/order/use-cases/get-user-orders"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

beforeEach(async () => {
  await db.delete(order)
  await db.delete(user)
  await db.insert(user).values(ORDER_USERS)
  await db.insert(order).values(ORDERS)
  signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })
})

describe("getUserOrders", () => {
  it("lists an account's orders newest first with what it paid after refunds per currency", async () => {
    await expect(executeQuery(userOrdersQuery({ userId: BUYER_ID }))).resolves.toStrictEqual({
      orders: [
        {
          description: "Core",
          id: PAID_CORE.id,
          placedAt: PAID_CORE.placedAt,
          refunded: { amount: 0, currency: DEFAULT_CURRENCY.CODE },
          status: POLAR.ORDER_STATUS.PAID,
          total: { amount: 199, currency: DEFAULT_CURRENCY.CODE },
        },
        {
          description: "Agency",
          id: PARTLY_REFUNDED_AGENCY.id,
          placedAt: PARTLY_REFUNDED_AGENCY.placedAt,
          refunded: { amount: 200, currency: TESTING.CURRENCY.EURO },
          status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
          total: { amount: 719.2, currency: TESTING.CURRENCY.EURO },
        },
      ],
      revenue: [
        { amount: 519.2, currency: TESTING.CURRENCY.EURO },
        { amount: 199, currency: DEFAULT_CURRENCY.CODE },
      ],
    })
  })

  it("counts the refunded tax with the refund, in the order and in what the account paid", async () => {
    await db.delete(order)
    await db.insert(order).values(orderRow({ ...TAXED_ORDER.REFUNDED, userId: BUYER_ID }))

    const refundedInFull = await executeQuery(userOrdersQuery({ userId: BUYER_ID }))

    expect(refundedInFull.orders).toMatchObject([{ refunded: { amount: 123 }, total: { amount: 123 } }])
    expect(refundedInFull.revenue).toStrictEqual([{ amount: 0, currency: DEFAULT_CURRENCY.CODE }])

    await db.insert(order).values(orderRow({ ...TAXED_ORDER.PARTLY_REFUNDED, userId: BUYER_ID }))

    const refundedInPart = await executeQuery(userOrdersQuery({ userId: BUYER_ID }))

    expect(refundedInPart.revenue).toStrictEqual([{ amount: 73.8, currency: DEFAULT_CURRENCY.CODE }])
  })

  it("leaves a pending order out of what the account paid", async () => {
    const { orders, revenue } = await executeQuery(userOrdersQuery({ userId: OTHER_BUYER_ID }))

    expect(orders).toHaveLength(1)
    expect(revenue).toStrictEqual([])
  })

  it("rejects a caller without the permission to read orders", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: BUYER_ID, role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(userOrdersQuery({ userId: BUYER_ID }))).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })
})
