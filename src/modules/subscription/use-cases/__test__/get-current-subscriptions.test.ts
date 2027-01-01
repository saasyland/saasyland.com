import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { subscriptionRow } from "~/src/modules/subscription/__test__/fixtures/subscription"
import { subscription } from "~/src/modules/subscription/subscription.schema"
import { currentSubscriptionsQuery } from "~/src/modules/subscription/use-cases/get-current-subscriptions"
import { user } from "~/src/modules/user/user.schema"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const BUYER_ID = "01900000-0000-7000-8000-000000000051"
const OTHER_BUYER_ID = "01900000-0000-7000-8000-000000000052"

const MONTHLY = subscriptionRow({ currentPeriodEnd: new Date("2026-12-16T10:00:00.000Z"), id: "sub_monthly", userId: BUYER_ID })

const YEARLY_ENDED = subscriptionRow({
  amount: 19_000,
  cancelAtPeriodEnd: true,
  currency: TESTING.POLAR_CURRENCY.EURO,
  currentPeriodEnd: new Date("2026-05-01T10:00:00.000Z"),
  endedAt: new Date("2026-05-01T10:00:00.000Z"),
  id: "sub_yearly",
  productName: "Yearly plan",
  recurringInterval: POLAR.RECURRING_INTERVAL.YEAR,
  status: POLAR.SUBSCRIPTION_STATUS.CANCELED,
  userId: BUYER_ID,
})

const OTHER = subscriptionRow({ id: "sub_other", userId: OTHER_BUYER_ID })

beforeEach(async () => {
  await db.delete(subscription)
  await db.delete(user)
  await db.insert(user).values([
    { email: "ada@example.test", id: BUYER_ID, name: "Ada" },
    { email: "grace@example.test", id: OTHER_BUYER_ID, name: "Grace" },
  ])
  await db.insert(subscription).values([YEARLY_ENDED, OTHER, MONTHLY])
})

describe("getCurrentSubscriptions", () => {
  it("lists the signed-in account's own subscriptions, the latest period first, with their price per interval", async () => {
    signInAs({ id: BUYER_ID, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(currentSubscriptionsQuery)).resolves.toStrictEqual({
      subscriptions: [
        {
          cancelAtPeriodEnd: false,
          currentPeriodEnd: MONTHLY.currentPeriodEnd,
          endedAt: null,
          id: MONTHLY.id,
          price: { amount: 29, currency: DEFAULT_CURRENCY.CODE },
          productName: MONTHLY.productName,
          recurringInterval: POLAR.RECURRING_INTERVAL.MONTH,
          recurringIntervalCount: 1,
          status: POLAR.SUBSCRIPTION_STATUS.ACTIVE,
        },
        {
          cancelAtPeriodEnd: true,
          currentPeriodEnd: YEARLY_ENDED.currentPeriodEnd,
          endedAt: YEARLY_ENDED.endedAt,
          id: YEARLY_ENDED.id,
          price: { amount: 190, currency: TESTING.CURRENCY.EURO },
          productName: "Yearly plan",
          recurringInterval: POLAR.RECURRING_INTERVAL.YEAR,
          recurringIntervalCount: 1,
          status: POLAR.SUBSCRIPTION_STATUS.CANCELED,
        },
      ],
    })
  })

  it("refuses a visitor who is not signed in", async () => {
    signOut()

    await expect(executeQuery(currentSubscriptionsQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})
