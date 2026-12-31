import { env } from "cloudflare:workers"

import { inArray } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_DASHBOARD_HOSTS, polarServerOf } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"
import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import { orderRow } from "~/src/modules/order/__test__/fixtures/order"
import { order } from "~/src/modules/order/order.schema"
import { user } from "~/src/modules/user/user.schema"

import { insertEach } from "~/src/lib/testing/lib/d1"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const ADMIN_ID = "01900000-0000-7000-8000-000000000021"
const BUYER_ID = "01900000-0000-7000-8000-000000000022"
const LINKED_BUYER_ID = "01900000-0000-7000-8000-000000000023"
const OTHER_PRODUCT_ID = "00000000-0000-4000-8000-00000000ffff"

const UNMATCHED = orderRow({
  currency: TESTING.POLAR_CURRENCY.EURO,
  customerId: "cus_unmatched",
  id: "ord_unmatched",
  placedAt: new Date("2026-11-16T09:00:00.000Z"),
  productId: POLAR_PRODUCT_IDS[LICENSE.TIER.AGENCY],
  totalAmount: 71_920,
})

const LATER_UNMATCHED = orderRow({
  currency: "jpy",
  customerId: "cus_later",
  id: "ord_later",
  placedAt: new Date("2026-11-17T09:00:00.000Z"),
  productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE],
  totalAmount: 37_000,
})

const LICENSED = orderRow({ id: "ord_licensed", productId: POLAR_PRODUCT_IDS[LICENSE.TIER.COMPLETE], userId: BUYER_ID })
const REVOKED = orderRow({ id: "ord_revoked", productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE], userId: BUYER_ID })
const REFUNDED = orderRow({ id: "ord_refunded", productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE], status: POLAR.ORDER_STATUS.REFUNDED })
const PARTIALLY_REFUNDED = orderRow({
  id: "ord_partially_refunded",
  productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE],
  status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
})
const PENDING = orderRow({ id: "ord_pending", productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE], status: POLAR.ORDER_STATUS.PENDING })
const OTHER_PRODUCT = orderRow({ id: "ord_other_product", productId: OTHER_PRODUCT_ID })

const dashboardUrl = (orderId: string): string =>
  `https://${POLAR_DASHBOARD_HOSTS[polarServerOf(env.POLAR_SERVER)]}/dashboard/${POLAR.ORGANIZATION_SLUG}/sales/${orderId}`

beforeEach(async () => {
  await db.delete(order)
  await db.delete(revokedLicenseOrder)
  await db.delete(license)
  await db.delete(user)
  await db.insert(user).values([
    { email: "admin@example.test", id: ADMIN_ID, name: "Admin", role: AUTH.ROLE.ADMIN },
    { email: "buyer@example.test", id: BUYER_ID, name: "Buyer", role: AUTH.ROLE.CUSTOMER },
    { email: "linked@example.test", id: LINKED_BUYER_ID, name: "Linked buyer", role: AUTH.ROLE.CUSTOMER },
  ])
  await insertEach({
    rows: [UNMATCHED, LATER_UNMATCHED, LICENSED, REVOKED, REFUNDED, PARTIALLY_REFUNDED, PENDING, OTHER_PRODUCT],
    table: order,
  })
  await db.insert(license).values({
    id: "buyer-license",
    polarCustomerId: LICENSED.customerId,
    polarOrderId: LICENSED.id,
    status: LICENSE.STATUS.ACTIVE,
    tier: LICENSE.TIER.COMPLETE,
    userId: BUYER_ID,
  })
  await db.insert(revokedLicenseOrder).values({ polarOrderId: REVOKED.id, userId: BUYER_ID })
  signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })
})

describe("getUnlicensedOrders", () => {
  it("lists the paid licence orders without a licence, newest first, with their amount and their page in Polar", async () => {
    await expect(executeQuery(unlicensedOrdersQuery)).resolves.toStrictEqual({
      rows: [
        {
          amount: 37_000,
          currency: TESTING.CURRENCY.YEN,
          customerId: LATER_UNMATCHED.customerId,
          id: LATER_UNMATCHED.id,
          placedAt: LATER_UNMATCHED.placedAt,
          polarUrl: dashboardUrl(LATER_UNMATCHED.id),
        },
        {
          amount: 719.2,
          currency: TESTING.CURRENCY.EURO,
          customerId: UNMATCHED.customerId,
          id: UNMATCHED.id,
          placedAt: UNMATCHED.placedAt,
          polarUrl: dashboardUrl(UNMATCHED.id),
        },
      ],
    })
  })

  it("drops an order once its licence is granted", async () => {
    await db.insert(license).values({
      id: "linked-license",
      polarCustomerId: UNMATCHED.customerId,
      polarOrderId: UNMATCHED.id,
      tier: LICENSE.TIER.AGENCY,
      userId: LINKED_BUYER_ID,
    })

    const { rows } = await executeQuery(unlicensedOrdersQuery)

    expect(rows.map(({ id }) => id)).toStrictEqual([LATER_UNMATCHED.id])
  })

  it("answers an empty list when every paid licence order has its licence", async () => {
    await db.delete(order).where(inArray(order.id, [UNMATCHED.id, LATER_UNMATCHED.id]))

    await expect(executeQuery(unlicensedOrdersQuery)).resolves.toStrictEqual({ rows: [] })
  })

  it("rejects a caller without the permission to read orders", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: BUYER_ID, role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(unlicensedOrdersQuery)).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(unlicensedOrdersQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})
