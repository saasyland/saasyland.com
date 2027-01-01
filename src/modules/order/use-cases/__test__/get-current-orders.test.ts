import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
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
  PAID_CORE,
  PARTLY_REFUNDED_AGENCY,
} from "~/src/modules/order/__test__/fixtures/order-buyers"
import { order } from "~/src/modules/order/order.schema"
import { currentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const CHECKOUT_ID = "4b1f1a63-6d4e-4c3f-9d8e-2f6a0b7c9d10"

beforeEach(async () => {
  await db.delete(order)
  await db.delete(user)
  await db.insert(user).values(ORDER_USERS)
  await db.insert(order).values([{ ...PAID_CORE, checkoutId: CHECKOUT_ID }, ...ORDERS.filter(({ id }) => id !== PAID_CORE.id)])
})

describe("getCurrentOrders", () => {
  it("lists the signed-in account's own orders newest first, with the checkout each came from and its invoice number", async () => {
    signInAs({ id: BUYER_ID })

    await expect(executeQuery(currentOrdersQuery)).resolves.toStrictEqual({
      orders: [
        {
          checkoutId: CHECKOUT_ID,
          description: "Core",
          id: PAID_CORE.id,
          invoiceNumber: PAID_CORE.invoiceNumber,
          placedAt: PAID_CORE.placedAt,
          refunded: { amount: 0, currency: DEFAULT_CURRENCY.CODE },
          status: POLAR.ORDER_STATUS.PAID,
          total: { amount: 199, currency: DEFAULT_CURRENCY.CODE },
        },
        {
          checkoutId: null,
          description: "Agency",
          id: PARTLY_REFUNDED_AGENCY.id,
          invoiceNumber: PARTLY_REFUNDED_AGENCY.invoiceNumber,
          placedAt: PARTLY_REFUNDED_AGENCY.placedAt,
          refunded: { amount: 200, currency: TESTING.CURRENCY.EURO },
          status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
          total: { amount: 719.2, currency: TESTING.CURRENCY.EURO },
        },
      ],
    })
  })

  it("shows what was refunded with its tax, so the refund of a whole order equals its total", async () => {
    await db.delete(order)
    await db
      .insert(order)
      .values([
        orderRow({ ...TAXED_ORDER.REFUNDED, placedAt: new Date("2026-11-19T09:00:00.000Z"), userId: BUYER_ID }),
        orderRow({ ...TAXED_ORDER.PARTLY_REFUNDED, placedAt: new Date("2026-11-18T09:00:00.000Z"), userId: BUYER_ID }),
      ])
    signInAs({ id: BUYER_ID })

    const { orders } = await executeQuery(currentOrdersQuery)

    expect(orders.map(({ refunded, total }) => ({ refunded: refunded.amount, total: total.amount }))).toStrictEqual([
      { refunded: 123, total: 123 },
      { refunded: 49.2, total: 123 },
    ])
  })

  it("shows an administrator only their own orders, never another account's", async () => {
    signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(currentOrdersQuery)).resolves.toStrictEqual({ orders: [] })
  })

  it("refuses a visitor who is not signed in", async () => {
    signOut()

    await expect(executeQuery(currentOrdersQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})
