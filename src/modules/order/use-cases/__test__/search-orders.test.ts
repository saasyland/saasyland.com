import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import {
  ADMIN_ID,
  ORDERS,
  ORDER_USERS,
  PAID_CORE,
  PARTLY_REFUNDED_AGENCY,
  REFUNDED_GUEST,
} from "~/src/modules/order/__test__/fixtures/order-buyers"
import { order } from "~/src/modules/order/order.schema"
import { searchOrdersQuery } from "~/src/modules/order/use-cases/search-orders"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

import { ROUTES } from "~/src/routes"

const idsFor = async (text: string): Promise<string[]> => {
  const hits = await executeQuery(searchOrdersQuery({ text }))

  return hits.map(({ id }) => id)
}

beforeEach(async () => {
  await db.delete(order)
  await db.delete(user)
  await db.insert(user).values(ORDER_USERS)
  await db.insert(order).values(ORDERS)
})

describe("searchOrders", () => {
  it("finds an order by its ID and names its customer, newest first", async () => {
    signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(searchOrdersQuery({ text: "ORD_PAID" }))).resolves.toStrictEqual([
      {
        detail: `${PAID_CORE.id} · ${PAID_CORE.description}`,
        id: PAID_CORE.id,
        title: "Ada Buyer",
        to: `${ROUTES.ADMIN.ORDERS.INDEX}/${PAID_CORE.id}`,
      },
    ])
  })

  it("finds orders by the customer's name, email or Polar customer ID", async () => {
    signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })

    await expect(idsFor("ada buyer")).resolves.toStrictEqual([PAID_CORE.id, PARTLY_REFUNDED_AGENCY.id])
    await expect(idsFor("grace@")).resolves.toHaveLength(1)
    await expect(idsFor("cus_guest")).resolves.toStrictEqual([REFUNDED_GUEST.id])
  })

  it("names an order without an account by its Polar customer", async () => {
    signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })

    const [hit] = await executeQuery(searchOrdersQuery({ text: "cus_guest" }))

    expect(hit?.title).toBe(REFUNDED_GUEST.customerId)
  })

  it("refuses a caller who may not read orders", async () => {
    signInAs({ id: ADMIN_ID, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(searchOrdersQuery({ text: "ord" }))).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})
