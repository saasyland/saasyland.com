import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { JSON_NULL } from "~/src/platform/testing/lib/json-null"
import { executeQuery } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_ORDER_STATUS, POLAR_SUBSCRIPTION_STATUS } from "~/src/integrations/polar/polar.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { orderRow } from "~/src/modules/order/__test__/fixtures/order"
import { order } from "~/src/modules/order/order.schema"
import { buyerRetentionQuery } from "~/src/modules/order/use-cases/get-buyer-retention"
import { churnQuery } from "~/src/modules/order/use-cases/get-churn"
import { salesFunnelQuery } from "~/src/modules/order/use-cases/get-sales-funnel"
import { subscriptionRow } from "~/src/modules/subscription/__test__/fixtures/subscription"
import { subscription } from "~/src/modules/subscription/subscription.schema"
import { user } from "~/src/modules/user/user.schema"

const NOW = new Date("2026-11-20T15:00:00.000Z")
const ADMIN_ID = "01900000-0000-7000-8000-000000000051"
const RECENTLY = new Date("2026-11-18T10:00:00.000Z")
const LAST_QUARTER = new Date("2026-09-10T10:00:00.000Z")

const USERS = [
  { createdAt: LAST_QUARTER, email: "admin@example.test", emailVerified: true, id: ADMIN_ID, name: "Admin", role: ROLE_CODES.ADMIN },
  { createdAt: RECENTLY, email: "ada@example.test", emailVerified: true, id: crypto.randomUUID(), name: "Ada", role: ROLE_CODES.CUSTOMER },
  {
    createdAt: RECENTLY,
    email: "grace@example.test",
    emailVerified: false,
    id: crypto.randomUUID(),
    name: "Grace",
    role: ROLE_CODES.CUSTOMER,
  },
]

const ORDERS = [
  orderRow({ placedAt: RECENTLY }),
  orderRow({ placedAt: RECENTLY, refundedAmount: 19_900, status: POLAR_ORDER_STATUS.REFUNDED }),
  orderRow({ placedAt: RECENTLY, status: POLAR_ORDER_STATUS.PENDING }),
  orderRow({ placedAt: LAST_QUARTER }),
]

const LICENSES = [
  licenseRow({ activatedAt: RECENTLY, deliveredAt: RECENTLY, id: "lic-recent", purchaseCreatedAt: RECENTLY, userId: JSON_NULL }),
  licenseRow({
    activatedAt: LAST_QUARTER,
    id: "lic-refunded",
    key: "key-2",
    polarLicenseKeyId: "polar-2",
    purchaseCreatedAt: LAST_QUARTER,
    status: LICENSE_STATUS.REFUNDED,
    userId: JSON_NULL,
  }),
  licenseRow({ id: "lic-idle", key: "key-3", polarLicenseKeyId: "polar-3", purchaseCreatedAt: LAST_QUARTER, userId: JSON_NULL }),
]

const SUBSCRIPTIONS = [
  subscriptionRow({ endedAt: RECENTLY, startedAt: LAST_QUARTER, status: POLAR_SUBSCRIPTION_STATUS.CANCELED }),
  subscriptionRow({ cancelAtPeriodEnd: true, startedAt: LAST_QUARTER }),
  subscriptionRow({ startedAt: LAST_QUARTER }),
  subscriptionRow({ startedAt: RECENTLY }),
]

const signInAs = (role: string): void => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role, userId: ADMIN_ID }))
}

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
  await db.delete(license)
  await db.delete(order)
  await db.delete(subscription)
  await db.delete(user)
  await db.insert(user).values(USERS)
  await db.insert(order).values(ORDERS)
  await db.insert(license).values(LICENSES)
  await db.insert(subscription).values(SUBSCRIPTIONS)
  signInAs(ROLE_CODES.ADMIN)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("getSalesFunnel", () => {
  it("counts the accounts, verified addresses, paid orders, activations and generated projects of the period", async () => {
    await expect(executeQuery(salesFunnelQuery())).resolves.toStrictEqual({
      accounts: 2,
      activated: 1,
      generated: 1,
      orders: 2,
      verified: 1,
    })
  })

  it("reaches back further for a longer period", async () => {
    await expect(executeQuery(salesFunnelQuery({ range: TIME_RANGE.LAST_12_MONTHS }))).resolves.toStrictEqual({
      accounts: 3,
      activated: 2,
      generated: 1,
      orders: 3,
      verified: 2,
    })
  })

  it.each([ROLE_CODES.CUSTOMER, ROLE_CODES.EDITOR])("refuses a %s", async (role) => {
    signInAs(role)

    await expect(executeQuery(salesFunnelQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })
})

describe("getChurn", () => {
  it("counts the subscriptions that ended, those set to cancel and the refunded orders of the period", async () => {
    await expect(executeQuery(churnQuery())).resolves.toStrictEqual({
      activeAtStart: 3,
      cancelling: 1,
      churned: 1,
      orders: 2,
      refunded: 1,
    })
  })

  it.each([ROLE_CODES.CUSTOMER, ROLE_CODES.EDITOR])("refuses a %s", async (role) => {
    signInAs(role)

    await expect(executeQuery(churnQuery({ range: TIME_RANGE.LAST_7_DAYS }))).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })
})

describe("getBuyerRetention", () => {
  it("lists the last 12 months, newest first, with each month's licences and how many were activated, used and kept", async () => {
    const { rows } = await executeQuery(buyerRetentionQuery)

    expect(rows).toHaveLength(12)
    expect(rows[0]).toStrictEqual({
      activated: 1,
      active: 1,
      buyers: 1,
      generated: 1,
      id: "2026-11",
      month: new Date("2026-11-01T00:00:00.000Z"),
    })
    expect(rows.find(({ id }) => id === "2026-09")).toStrictEqual({
      activated: 1,
      active: 1,
      buyers: 2,
      generated: 0,
      id: "2026-09",
      month: new Date("2026-09-01T00:00:00.000Z"),
    })
    expect(rows.at(-1)).toStrictEqual({
      activated: 0,
      active: 0,
      buyers: 0,
      generated: 0,
      id: "2025-12",
      month: new Date("2025-12-01T00:00:00.000Z"),
    })
  })

  it.each([ROLE_CODES.CUSTOMER, ROLE_CODES.EDITOR])("refuses a %s", async (role) => {
    signInAs(role)

    await expect(executeQuery(buyerRetentionQuery)).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN })
  })
})
