import type { models } from "@polar-sh/sdk/2026-10"
import { PLATFORM } from "@saasyland/stack/api"

import { createGuestPolarOrder, createPolarOrder, namePolarCustomer, seedPolarLicenseKey } from "~/src/platform/testing/mocks/polar"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_STATUS, LICENSE_TIER, type LicenseTier } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"
import { order } from "~/src/modules/order/order.schema"

import { TIER_PRICES } from "~/src/data/license"

import { DEMO_LEARNER, type DemoPerson, type DemoSeed, daysBefore, demoEmail, demoId } from "~/e2e/data/demo"
import {
  DEMO_GUEST_ORDERS,
  DEMO_LEARNER_ORDER,
  DEMO_LEARNER_ORDER_ID,
  DEMO_ORDERS,
  type DemoOrder,
  EURO,
  POUND,
  demoOrderId,
} from "~/e2e/data/license.demo"
import pricingMessages from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }

const POUND_PRICES = {
  [LICENSE_TIER.AGENCY]: 789,
  [LICENSE_TIER.COMPLETE]: 349,
  [LICENSE_TIER.CORE]: 219,
} as const satisfies Record<LicenseTier, number>

const DAYS_TO_REFUND = 2

const KEY_PREFIX = "SAASY"

const KEY_GROUP_LENGTH = 4

const KEY_GROUPS = 3

const DEMO_MACHINES = [
  { daysAgo: 48, label: "MacBook Pro", platform: PLATFORM.MACOS },
  { daysAgo: 20, label: "Release runner", platform: PLATFORM.LINUX },
] as const

const licenseKey = (id: string): string => {
  const letters = demoId(`key:${id}`).replaceAll("-", "").toUpperCase()
  const groups = Array.from({ length: KEY_GROUPS }, (_, group) => letters.slice(group * KEY_GROUP_LENGTH, (group + 1) * KEY_GROUP_LENGTH))

  return [KEY_PREFIX, ...groups].join("-")
}

const price = ({ currency, tier }: DemoOrder): number => {
  if (currency === POUND) {
    return toMinorUnits({ amount: POUND_PRICES[tier], currency })
  }

  return toMinorUnits({ amount: TIER_PRICES[tier], currency })
}

type PlaceOrder = (input: { readonly overrides: Partial<models.Order>; readonly productId: string }) => models.Order

const writeOrder = async ({
  now,
  order: demoOrder,
  place,
  userId,
}: {
  readonly now: number
  readonly order: DemoOrder
  readonly place: PlaceOrder
  readonly userId: string | null
}): Promise<{ readonly customerId: string; readonly id: string; readonly placedAt: Date }> => {
  const { country, currency, daysAgo, isRefunded = false, tier } = demoOrder
  const id = demoOrderId(demoOrder)
  const placedAt = daysBefore({ days: daysAgo, now })
  const totalAmount = price(demoOrder)
  const refunded = { refundedAmount: totalAmount, status: POLAR_ORDER_STATUS.REFUNDED }
  const paid = { refundedAmount: 0, status: POLAR_ORDER_STATUS.PAID }
  const { refundedAmount, status } = isRefunded ? refunded : paid
  const productId = POLAR_PRODUCT_IDS[tier]
  const placed = place({
    overrides: {
      billing_address: { country },
      billing_name: demoOrder.buyer.name,
      created_at: placedAt.toISOString(),
      currency: currency.toLowerCase(),
      discount_amount: 0,
      id,
      net_amount: totalAmount,
      refundable_amount: totalAmount - refundedAmount,
      refunded_amount: refundedAmount,
      status,
      subtotal_amount: totalAmount,
      total_amount: totalAmount,
    },
    productId,
  })
  const row = {
    billingCountry: country,
    changedAt: isRefunded ? daysBefore({ days: daysAgo - DAYS_TO_REFUND, now }) : placedAt,
    currency: placed.currency,
    customerId: placed.customer_id,
    description: pricingMessages.tiers[tier].name,
    discountAmount: 0,
    id,
    netAmount: totalAmount,
    placedAt,
    productId,
    refundedAmount,
    status,
    subtotalAmount: totalAmount,
    totalAmount,
    userId,
  }

  await db.insert(order).values(row).onConflictDoUpdate({ set: row, target: order.id })

  return { customerId: placed.customer_id, id, placedAt }
}

const writeLicense = async ({ now, order: demoOrder }: { readonly now: number; readonly order: DemoOrder<DemoPerson> }): Promise<void> => {
  const { email, id: userId, name } = demoOrder.buyer
  const { customerId, id, placedAt } = await writeOrder({
    now,
    order: demoOrder,

    place: (input) => {
      namePolarCustomer({ email, externalId: userId, name })

      return createPolarOrder({ ...input, externalCustomerId: userId })
    },

    userId,
  })
  const row = {
    id: demoId(`license:${id}`),
    key: licenseKey(id),
    polarCustomerId: customerId,
    polarLicenseKeyId: demoId(`license-key:${id}`),
    polarOrderId: id,
    purchaseCreatedAt: placedAt,
    status: demoOrder.isRefunded === true ? LICENSE_STATUS.REFUNDED : LICENSE_STATUS.ACTIVE,
    tier: demoOrder.tier,
    userId,
  }

  await db.insert(license).values(row).onConflictDoUpdate({ set: row, target: license.id })
}

const writeGuestOrder = async ({ now, order: demoOrder }: { readonly now: number; readonly order: DemoOrder }): Promise<void> => {
  await writeOrder({
    now,
    order: demoOrder,
    place: (input) => createGuestPolarOrder({ ...input, email: demoEmail(demoOrder.buyer.name), name: demoOrder.buyer.name }),
    userId: null,
  })
}

export const seedDemoLicenses: DemoSeed = async (now) => {
  await Promise.all([
    ...DEMO_ORDERS.map((demoOrder) => writeLicense({ now, order: demoOrder })),
    ...DEMO_GUEST_ORDERS.map((demoOrder) => writeGuestOrder({ now, order: demoOrder })),
  ])
  seedPolarLicenseKey({
    activations: DEMO_MACHINES.map(({ daysAgo, label, platform }) => ({
      createdAt: daysBefore({ days: daysAgo, now }).toISOString(),
      id: demoId(`activation:${label}`),
      label,
      meta: { platform },
    })),
    externalCustomerId: DEMO_LEARNER.id,
    key: licenseKey(DEMO_LEARNER_ORDER_ID),
    licenseKeyId: demoId(`license-key:${DEMO_LEARNER_ORDER_ID}`),
    productId: POLAR_PRODUCT_IDS[DEMO_LEARNER_ORDER.tier],
  })

  return `Demo orders in ${[DEFAULT_CURRENCY_CODE, EURO, POUND].join(", ")}, one of them refunded, ${String(DEMO_GUEST_ORDERS.length)} without an account and the licences of the others: ${String(DEMO_ORDERS.length + DEMO_GUEST_ORDERS.length)}`
}
