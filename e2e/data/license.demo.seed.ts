import type { models } from "@polar-sh/sdk/2026-10"
import { PLATFORM } from "@saasyland/stack/api"

import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"

import type { CurrencyCode } from "~/src/modules/_core/constants/currency"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_STATUS, LICENSE_TIER, type LicenseTier } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { order } from "~/src/modules/order/order.schema"

import { TIER_PRICES } from "~/src/data/license"

import { DEMO_LEARNER, type DemoSeed, daysBefore, demoEmail, demoId, demoPerson } from "~/e2e/data/demo"
import pricingMessages from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }

const EURO: CurrencyCode = "EUR"

const POUND: CurrencyCode = "GBP"

const POUND_PRICES = {
  [LICENSE_TIER.AGENCY]: 789,
  [LICENSE_TIER.COMPLETE]: 349,
  [LICENSE_TIER.CORE]: 219,
} as const satisfies Record<LicenseTier, number>

const DAYS_TO_REFUND = 2

const KEY_PREFIX = "SAASY"

const KEY_GROUP_LENGTH = 4

const KEY_GROUPS = 3

interface DemoOrder {
  readonly buyer: string
  readonly country: models.Address["country"]
  readonly currency: CurrencyCode
  readonly daysAgo: number
  readonly isRefunded?: boolean
  readonly tier: LicenseTier
}

const LEARNER_ORDER: DemoOrder = {
  buyer: DEMO_LEARNER.name,
  country: "US",
  currency: DEFAULT_CURRENCY_CODE,
  daysAgo: 49,
  tier: LICENSE_TIER.COMPLETE,
}

const DEMO_ORDERS: readonly DemoOrder[] = [
  LEARNER_ORDER,
  { buyer: "Jonas Weber", country: "DE", currency: EURO, daysAgo: 46, tier: LICENSE_TIER.CORE },
  { buyer: "Lucas Martin", country: "FR", currency: EURO, daysAgo: 42, tier: LICENSE_TIER.COMPLETE },
  { buyer: "Kenji Sato", country: "JP", currency: DEFAULT_CURRENCY_CODE, daysAgo: 37, tier: LICENSE_TIER.AGENCY },
  { buyer: "Camille Dubois", country: "FR", currency: EURO, daysAgo: 32, tier: LICENSE_TIER.COMPLETE },
  { buyer: "Hannah Schmidt", country: "DE", currency: EURO, daysAgo: 28, tier: LICENSE_TIER.CORE },
  { buyer: "Wei Chen", country: "SG", currency: DEFAULT_CURRENCY_CODE, daysAgo: 26, tier: LICENSE_TIER.COMPLETE },
  { buyer: "Diego Fernández", country: "ES", currency: EURO, daysAgo: 23, isRefunded: true, tier: LICENSE_TIER.CORE },
  { buyer: "Emma Larsen", country: "DK", currency: EURO, daysAgo: 21, tier: LICENSE_TIER.COMPLETE },
  { buyer: "Noah Williams", country: "GB", currency: POUND, daysAgo: 16, tier: LICENSE_TIER.CORE },
  { buyer: "Rafael Costa", country: "BR", currency: DEFAULT_CURRENCY_CODE, daysAgo: 12, tier: LICENSE_TIER.COMPLETE },
  { buyer: "Arjun Mehta", country: "IN", currency: DEFAULT_CURRENCY_CODE, daysAgo: 8, tier: LICENSE_TIER.CORE },
  { buyer: "Julia Kowalska", country: "PL", currency: EURO, daysAgo: 6, tier: LICENSE_TIER.COMPLETE },
  { buyer: "Marco Bianchi", country: "IT", currency: EURO, daysAgo: 4, tier: LICENSE_TIER.AGENCY },
  { buyer: "Daniel Kim", country: "US", currency: DEFAULT_CURRENCY_CODE, daysAgo: 2, tier: LICENSE_TIER.COMPLETE },
  { buyer: "Oliver Brown", country: "GB", currency: POUND, daysAgo: 0, tier: LICENSE_TIER.COMPLETE },
]

const DEMO_GUEST_ORDERS: readonly DemoOrder[] = [
  { buyer: "Brightline Labs", country: "US", currency: DEFAULT_CURRENCY_CODE, daysAgo: 30, tier: LICENSE_TIER.COMPLETE },
  { buyer: "Northwind Studio", country: "CA", currency: DEFAULT_CURRENCY_CODE, daysAgo: 9, tier: LICENSE_TIER.AGENCY },
]

const DEMO_MACHINES = [
  { daysAgo: 48, label: "MacBook Pro", platform: PLATFORM.MACOS },
  { daysAgo: 20, label: "Release runner", platform: PLATFORM.LINUX },
] as const

const orderId = ({ buyer, daysAgo }: DemoOrder): string => demoId(`order:${buyer}:${String(daysAgo)}`)

export const DEMO_LEARNER_ORDER_ID = orderId(LEARNER_ORDER)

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
  const { db } = await import("~/src/integrations/drizzle-orm/drizzle.database")
  const { POLAR_PRODUCT_IDS } = await import("~/src/modules/license/license.utils")
  const { country, currency, daysAgo, isRefunded = false, tier } = demoOrder
  const id = orderId(demoOrder)
  const placedAt = daysBefore({ days: daysAgo, now })
  const totalAmount = price(demoOrder)
  const refunded = { refundedAmount: totalAmount, status: POLAR_ORDER_STATUS.REFUNDED }
  const paid = { refundedAmount: 0, status: POLAR_ORDER_STATUS.PAID }
  const { refundedAmount, status } = isRefunded ? refunded : paid
  const productId = POLAR_PRODUCT_IDS[tier]
  const placed = place({
    overrides: {
      billing_address: { country },
      billing_name: demoOrder.buyer,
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

const writeLicense = async ({ now, order: demoOrder }: { readonly now: number; readonly order: DemoOrder }): Promise<void> => {
  const { db } = await import("~/src/integrations/drizzle-orm/drizzle.database")
  const polar = await import("~/src/platform/testing/mocks/polar")
  const { email, id: userId, name } = demoPerson(demoOrder.buyer)
  const { customerId, id, placedAt } = await writeOrder({
    now,
    order: demoOrder,

    place: (input) => {
      polar.namePolarCustomer({ email, externalId: userId, name })

      return polar.createPolarOrder({ ...input, externalCustomerId: userId })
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
  const polar = await import("~/src/platform/testing/mocks/polar")

  await writeOrder({
    now,
    order: demoOrder,
    place: (input) => polar.createGuestPolarOrder({ ...input, email: demoEmail(demoOrder.buyer), name: demoOrder.buyer }),
    userId: null,
  })
}

export const seedDemoLicenses: DemoSeed = async (now) => {
  const { POLAR_PRODUCT_IDS } = await import("~/src/modules/license/license.utils")
  const polar = await import("~/src/platform/testing/mocks/polar")

  await Promise.all([
    ...DEMO_ORDERS.map((demoOrder) => writeLicense({ now, order: demoOrder })),
    ...DEMO_GUEST_ORDERS.map((demoOrder) => writeGuestOrder({ now, order: demoOrder })),
  ])
  polar.seedPolarLicenseKey({
    activations: DEMO_MACHINES.map(({ daysAgo, label, platform }) => ({
      createdAt: daysBefore({ days: daysAgo, now }).toISOString(),
      id: demoId(`activation:${label}`),
      label,
      meta: { platform },
    })),
    externalCustomerId: DEMO_LEARNER.id,
    key: licenseKey(DEMO_LEARNER_ORDER_ID),
    licenseKeyId: demoId(`license-key:${DEMO_LEARNER_ORDER_ID}`),
    productId: POLAR_PRODUCT_IDS[LEARNER_ORDER.tier],
  })

  return `Demo orders in ${[DEFAULT_CURRENCY_CODE, EURO, POUND].join(", ")}, one of them refunded, ${String(DEMO_GUEST_ORDERS.length)} without an account and the licences of the others: ${String(DEMO_ORDERS.length + DEMO_GUEST_ORDERS.length)}`
}
