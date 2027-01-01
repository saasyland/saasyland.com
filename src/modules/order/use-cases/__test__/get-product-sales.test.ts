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
import { order } from "~/src/modules/order/order.schema"
import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

import { insertEach } from "~/src/lib/testing/lib/d1"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const ADMIN_ID = "01900000-0000-7000-8000-000000000051"
const STARTER_ID = "00000000-0000-4000-8000-0000000000e1"
const TEAM_ID = "00000000-0000-4000-8000-0000000000e2"
const UNSOLD_ID = "00000000-0000-4000-8000-0000000000e3"

const ORDERS = [
  orderRow({ productId: STARTER_ID, totalAmount: 14_900 }),
  orderRow({ productId: STARTER_ID, refundedAmount: 4900, status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED, totalAmount: 14_900 }),
  orderRow({ currency: TESTING.POLAR_CURRENCY.EURO, productId: STARTER_ID, totalAmount: 13_900 }),
  orderRow({ productId: TEAM_ID, refundedAmount: 29_900, status: POLAR.ORDER_STATUS.REFUNDED, totalAmount: 29_900 }),
  orderRow({ currency: "jpy", productId: TEAM_ID, totalAmount: 30_000 }),
  orderRow({ productId: UNSOLD_ID, status: POLAR.ORDER_STATUS.PENDING, totalAmount: 50_000 }),
  orderRow({ productId: UNSOLD_ID, status: POLAR.ORDER_STATUS.DRAFT, totalAmount: 50_000 }),
  orderRow({ productId: UNSOLD_ID, status: POLAR.ORDER_STATUS.VOID, totalAmount: 50_000 }),
  orderRow({ productId: null, totalAmount: 9900 }),
]

beforeEach(async () => {
  await db.delete(order)
  await insertEach({ rows: ORDERS, table: order })
  signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })
})

describe("getProductSales", () => {
  it("counts each product's paid orders, refunded ones included, and adds up what they paid after refunds per currency", async () => {
    const { products } = await executeQuery(productSalesQuery)

    expect(products.toSorted((first, second) => first.productId.localeCompare(second.productId))).toStrictEqual([
      {
        productId: STARTER_ID,
        revenue: [
          { amount: 139, currency: TESTING.CURRENCY.EURO },
          { amount: 249, currency: DEFAULT_CURRENCY.CODE },
        ],
        sales: 3,
      },
      {
        productId: TEAM_ID,
        revenue: [
          { amount: 30_000, currency: TESTING.CURRENCY.YEN },
          { amount: 0, currency: DEFAULT_CURRENCY.CODE },
        ],
        sales: 2,
      },
    ])
  })

  it("takes the refunded tax off with the refund", async () => {
    await db.delete(order)
    await insertEach({
      rows: [
        orderRow({ ...TAXED_ORDER.REFUNDED, productId: TEAM_ID }),
        orderRow({ ...TAXED_ORDER.PARTLY_REFUNDED, productId: STARTER_ID }),
        orderRow({ ...TAXED_ORDER.REFUNDED, productId: STARTER_ID }),
      ],
      table: order,
    })

    const { products } = await executeQuery(productSalesQuery)

    expect(products.toSorted((first, second) => first.productId.localeCompare(second.productId))).toStrictEqual([
      { productId: STARTER_ID, revenue: [{ amount: 73.8, currency: DEFAULT_CURRENCY.CODE }], sales: 2 },
      { productId: TEAM_ID, revenue: [{ amount: 0, currency: DEFAULT_CURRENCY.CODE }], sales: 1 },
    ])
  })

  it("leaves out products with only pending, draft or void orders, and orders that name no product", async () => {
    const { products } = await executeQuery(productSalesQuery)

    expect(products.map(({ productId }) => productId)).not.toContain(UNSOLD_ID)
    expect(products).toHaveLength(2)
  })

  it("rejects a caller without the permission to read orders", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: ADMIN_ID, role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(productSalesQuery)).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(productSalesQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})
