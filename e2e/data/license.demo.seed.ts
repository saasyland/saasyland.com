import type { models } from "@polar-sh/sdk/2026-10"
import { PLATFORM } from "@saasyland/stack/api"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"

import { createGuestPolarOrder, createPolarOrder, namePolarCustomer, seedPolarLicenseKey } from "~/src/lib/testing/mocks/polar"

import { DEMO_LEARNER, daysBefore, demoEmail, demoId } from "~/e2e/data/demo"
import { DEMO_GUEST_ORDERS, DEMO_LEARNER_ORDER, DEMO_LEARNER_ORDER_ID, DEMO_ORDERS, demoOrderId } from "~/e2e/data/license.demo"
import type { E2e } from "~/e2e/e2e.types"
import pricingMessages from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }

const POUND_PRICES = {
  [LICENSE.TIER.AGENCY]: 789,
  [LICENSE.TIER.COMPLETE]: 349,
  [LICENSE.TIER.CORE]: 219,
} as const satisfies Record<License["select"]["tier"], number>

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

const price = ({ currency, tier }: E2e["demoGuestOrder"]): number => {
  if (currency === TESTING.CURRENCY.POUND) {
    return toMinorUnits({ amount: POUND_PRICES[tier], currency })
  }

  return toMinorUnits({ amount: PRICING.TIER_PRICES[tier], currency })
}

const writeOrder = async ({
  now,
  order: demoOrder,
  place,
  userId,
}: {
  readonly now: number
  readonly order: E2e["demoGuestOrder"]
  readonly place: (input: { readonly overrides: Partial<models.Order>; readonly productId: models.Product["id"] }) => models.Order
  readonly userId: Order["select"]["userId"]
}) => {
  const { country, currency, daysAgo, isRefunded = false, tier } = demoOrder
  const id = demoOrderId(demoOrder)
  const placedAt = daysBefore({ days: daysAgo, now })
  const totalAmount = price(demoOrder)
  const refunded = { refundedAmount: totalAmount, status: POLAR.ORDER_STATUS.REFUNDED }
  const paid = { refundedAmount: 0, status: POLAR.ORDER_STATUS.PAID }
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

const writeLicense = async ({ now, order: demoOrder }: { readonly now: number; readonly order: E2e["demoOrder"] }): Promise<void> => {
  const {
    buyer: { email, id: userId, name },
    isRefunded = false,
  } = demoOrder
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
    status: isRefunded ? LICENSE.STATUS.REFUNDED : LICENSE.STATUS.ACTIVE,
    tier: demoOrder.tier,
    userId,
  }

  await db.insert(license).values(row).onConflictDoUpdate({ set: row, target: license.id })
}

const writeGuestOrder = async ({
  now,
  order: demoOrder,
}: {
  readonly now: number
  readonly order: E2e["demoGuestOrder"]
}): Promise<void> => {
  await writeOrder({
    now,
    order: demoOrder,
    place: (input) => createGuestPolarOrder({ ...input, email: demoEmail(demoOrder.buyer.name), name: demoOrder.buyer.name }),
    userId: null,
  })
}

export const seedDemoLicenses: E2e["demoSeed"] = async (now) => {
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

  return `Demo orders in ${[DEFAULT_CURRENCY.CODE, TESTING.CURRENCY.EURO, TESTING.CURRENCY.POUND].join(", ")}, one of them refunded, ${DEMO_GUEST_ORDERS.length} without an account and the licences of the others: ${DEMO_ORDERS.length + DEMO_GUEST_ORDERS.length}`
}
