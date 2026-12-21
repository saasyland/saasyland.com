import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"
import { signInAs } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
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

afterEach(() => {
  vi.restoreAllMocks()
})

describe("search-orders", () => {
  it("finds an order by its ID and names its customer, newest first", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: ADMIN_ID })

    await expect(executeQuery(searchOrdersQuery({ text: "ORD_PAID" }))).resolves.toStrictEqual([
      {
        detail: `${PAID_CORE.id} · ${PAID_CORE.description}`,
        id: PAID_CORE.id,
        title: "Ada Buyer",
        to: `${ROUTES.ADMIN.ORDERS}/${PAID_CORE.id}`,
      },
    ])
  })

  it("finds orders by the customer's name, email or Polar customer ID", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: ADMIN_ID })

    await expect(idsFor("ada buyer")).resolves.toStrictEqual([PAID_CORE.id, PARTLY_REFUNDED_AGENCY.id])
    await expect(idsFor("grace@")).resolves.toHaveLength(1)
    await expect(idsFor("cus_guest")).resolves.toStrictEqual([REFUNDED_GUEST.id])
  })

  it("names an order without an account by its Polar customer", async () => {
    signInAs({ role: ROLE_CODES.ADMIN, userId: ADMIN_ID })

    const [hit] = await executeQuery(searchOrdersQuery({ text: "cus_guest" }))

    expect(hit?.title).toBe(REFUNDED_GUEST.customerId)
  })

  it("refuses a caller who may not read orders", async () => {
    signInAs({ role: ROLE_CODES.CUSTOMER, userId: ADMIN_ID })

    await expect(executeQuery(searchOrdersQuery({ text: "ord" }))).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })
})
