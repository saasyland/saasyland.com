import { PolarClientError } from "@polar-sh/sdk"
import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { readOrFetchPriceSnapshot } from "~/src/integrations/polar/polar.prices"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { LICENSE_TEST_PRICES, testRegionalPrice } from "~/src/modules/license/__test__/fixtures/polar-product"
import { buyerTierAmount, buyerTierPrice, upgradePrice } from "~/src/modules/license/license.checkout"
import { LICENSE } from "~/src/modules/license/license.constants"
import { revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { orderRow } from "~/src/modules/order/__test__/fixtures/order"
import { order } from "~/src/modules/order/order.schema"
import type { Order } from "~/src/modules/order/order.types"
import { user } from "~/src/modules/user/user.schema"

import { createPolarOrder, revokePolarScope, seedPolarCatalogue } from "~/src/lib/testing/mocks/polar"
import { polarProductOf } from "~/src/lib/testing/mocks/polar-products"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

const receive = (headers: Readonly<Record<string, string>>): void => {
  vi.mocked(getRequest).mockReturnValue(new Request(TESTING.APP_URL, { headers }))
}

describe("the price a buyer pays for a tier", () => {
  it.each(LICENSE.TIERS)("charges the full %s price where no regional price applies", (tier) => {
    expect(buyerTierPrice(tier)).toBe(PRICING.TIER_PRICES[tier])

    receive({ [HTTP.HEADER.COUNTRY]: "US" })

    expect(buyerTierPrice(tier)).toBe(PRICING.TIER_PRICES[tier])
  })

  it.each([
    { country: "PT", prices: [199, 319, 719] },
    { country: "pl", prices: [174, 279, 629] },
    { country: "IN", prices: [149, 239, 539] },
    { country: "UA", prices: [124, 199, 449] },
  ])("charges a buyer from $country the regional price in whole dollars, rounded down", ({ country, prices }) => {
    receive({ [HTTP.HEADER.COUNTRY]: country })

    expect(LICENSE.TIERS.map((tier) => buyerTierPrice(tier))).toStrictEqual(prices)
  })

  it("charges the full price to a buyer who turned regional pricing off", () => {
    receive({ [HTTP.HEADER.COUNTRY]: "IN", Cookie: `${LICENSE.PPP.COOKIE}=${LICENSE.PPP.DECLINED}` })

    expect(buyerTierPrice(LICENSE.TIER.CORE)).toBe(PRICING.TIER_PRICES[LICENSE.TIER.CORE])
  })
})

describe("the tier prices read from Polar", () => {
  it.each([
    { country: "PT", prices: [199, 319, 719] },
    { country: "pl", prices: [174, 279, 629] },
    { country: "IN", prices: [149, 239, 539] },
    { country: "UA", prices: [124, 199, 449] },
  ])("charges a buyer from $country the regional price of the Polar price in whole dollars, rounded down", async ({ country, prices }) => {
    receive({ [HTTP.HEADER.COUNTRY]: country })
    const snapshot = await readOrFetchPriceSnapshot()

    expect(LICENSE.TIERS.map((tier) => buyerTierAmount({ snapshot, tier }))).toStrictEqual(
      prices.map((price) => toMinorUnits({ amount: price, currency: DEFAULT_CURRENCY.CODE })),
    )
  })

  it.each(LICENSE.TIERS)(
    "charges the full %s price from Polar where no regional price applies or the buyer turned it off",
    async (tier) => {
      const full = toMinorUnits({ amount: LICENSE_TEST_PRICES[tier], currency: DEFAULT_CURRENCY.CODE })
      const snapshot = await readOrFetchPriceSnapshot()

      expect(buyerTierAmount({ snapshot, tier })).toBe(full)

      receive({ [HTTP.HEADER.COUNTRY]: "US" })

      expect(buyerTierAmount({ snapshot, tier })).toBe(full)

      receive({ [HTTP.HEADER.COUNTRY]: "IN", Cookie: `${LICENSE.PPP.COOKIE}=${LICENSE.PPP.DECLINED}` })

      expect(buyerTierAmount({ snapshot, tier })).toBe(full)
    },
  )

  it("refuses to price a tier whose product Polar does not hold", async () => {
    seedPolarCatalogue({
      licenseKeyBenefits: [],
      products: [{ ...polarProductOf(POLAR_PRODUCT_IDS[LICENSE.TIER.CORE]), isArchived: true }],
    })

    const snapshot = await readOrFetchPriceSnapshot()

    expect(() => buyerTierAmount({ snapshot, tier: LICENSE.TIER.CORE })).toThrow(
      "The Polar price snapshot holds no price for the core product (POLAR_PRODUCT_IDS.core).",
    )
  })
})

const INCLUDED_VAT_RATE = 0.23
const REGIONAL_COUNTRY = "IN"
const FIRST_ORDER_ID = "polar-order-first"
const CHARGED_BACK_USER_ID = "user-charged-back"

const listPrice = (tier: License["select"]["tier"]): number =>
  toMinorUnits({ amount: LICENSE_TEST_PRICES[tier], currency: DEFAULT_CURRENCY.CODE })

const regionalPrice = (tier: License["select"]["tier"]): number =>
  toMinorUnits({
    amount: testRegionalPrice({ country: REGIONAL_COUNTRY, price: LICENSE_TEST_PRICES[tier] }),
    currency: DEFAULT_CURRENCY.CODE,
  })

const CORE_PRICE = listPrice(LICENSE.TIER.CORE)
const COMPLETE_PRICE = listPrice(LICENSE.TIER.COMPLETE)

const coreHolder = () => ({
  ...licenseRow({ polarCustomerId: crypto.randomUUID() }),
  polarLicenseKeyId: "polar-license-key-first",
  polarOrderId: FIRST_ORDER_ID,
})

const copyOrder = async ({
  customerId,
  overrides = {},
}: {
  readonly customerId: string
  readonly overrides?: Partial<Order["insert"]>
}): Promise<void> => {
  await db.insert(order).values(
    orderRow({
      customerId,
      discountAmount: 0,
      netAmount: CORE_PRICE,
      productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE],
      refundedTaxAmount: 0,
      subtotalAmount: CORE_PRICE,
      totalAmount: CORE_PRICE,
      ...overrides,
    }),
  )
}

const includedTax = (price: number): number => Math.round(price - price / (1 + INCLUDED_VAT_RATE))

describe("the price of an upgrade", () => {
  it("charges the higher tier's price less what the licence orders charged, read from their copies without asking Polar", async () => {
    const license = coreHolder()
    await copyOrder({ customerId: license.polarCustomerId })
    revokePolarScope(POLAR.SCOPE.ORDERS)

    await expect(upgradePrice({ license, tier: LICENSE.TIER.COMPLETE })).resolves.toStrictEqual({
      amount: COMPLETE_PRICE - CORE_PRICE,
      credit: CORE_PRICE,
      fromOrder: FIRST_ORDER_ID,
      fromTier: LICENSE.TIER.CORE,
      price: COMPLETE_PRICE,
    })
  })

  it("counts only the customer's paid or partly refunded licence orders in US dollars", async () => {
    const license = coreHolder()
    const customerId = license.polarCustomerId
    await copyOrder({ customerId })
    await copyOrder({ customerId, overrides: { refundedAmount: CORE_PRICE / 2, status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED } })
    await copyOrder({ customerId, overrides: { refundedAmount: CORE_PRICE, status: POLAR.ORDER_STATUS.REFUNDED } })
    await copyOrder({ customerId, overrides: { status: POLAR.ORDER_STATUS.PENDING } })
    await copyOrder({ customerId, overrides: { currency: TESTING.POLAR_CURRENCY.EURO } })
    await copyOrder({ customerId, overrides: { productId: crypto.randomUUID() } })
    await copyOrder({ customerId: crypto.randomUUID() })

    await expect(upgradePrice({ license, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({
      credit: CORE_PRICE + CORE_PRICE / 2,
    })
  })

  it("credits no order that ended with a lost payment dispute, which Polar leaves paid, and credits it again once restoreLicense forgets it", async () => {
    const license = coreHolder()
    const customerId = license.polarCustomerId
    const chargedBack = `polar-order-${crypto.randomUUID()}`
    const price = () => upgradePrice({ license, tier: LICENSE.TIER.COMPLETE })
    await copyOrder({ customerId })
    await copyOrder({ customerId, overrides: { id: chargedBack, netAmount: COMPLETE_PRICE, subtotalAmount: COMPLETE_PRICE } })
    await db.insert(user).values({ email: "charged-back@example.test", id: CHARGED_BACK_USER_ID, name: "Buyer" })
    await db.insert(revokedLicenseOrder).values({ polarOrderId: chargedBack, userId: CHARGED_BACK_USER_ID })

    await expect(price()).resolves.toMatchObject({ amount: COMPLETE_PRICE - CORE_PRICE, credit: CORE_PRICE })

    await db.delete(revokedLicenseOrder).where(eq(revokedLicenseOrder.polarOrderId, chargedBack))

    await expect(price()).resolves.toMatchObject({ amount: 0, credit: CORE_PRICE + COMPLETE_PRICE })
  })

  it("credits a price that included tax at what it charged, less what was refunded of it and of its tax", async () => {
    const license = coreHolder()
    const tax = includedTax(CORE_PRICE)
    const refunded = Math.floor((CORE_PRICE - tax) / 2)
    const refundedTax = Math.floor(tax / 2)
    await copyOrder({
      customerId: license.polarCustomerId,
      overrides: {
        netAmount: CORE_PRICE - tax,
        refundedAmount: refunded,
        refundedTaxAmount: refundedTax,
        status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
      },
    })

    await expect(upgradePrice({ license, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({
      credit: CORE_PRICE - refunded - refundedTax,
    })
  })

  it("credits a price that left tax out at the price alone, whatever tax was refunded on top of it", async () => {
    const license = coreHolder()
    const refunded = Math.floor(CORE_PRICE / 4)
    await copyOrder({
      customerId: license.polarCustomerId,
      overrides: {
        refundedAmount: refunded,
        refundedTaxAmount: includedTax(refunded),
        status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
      },
    })

    await expect(upgradePrice({ license, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({
      credit: CORE_PRICE - refunded,
    })
  })

  it("credits a discounted order at its price less the discount, tax included", async () => {
    const license = coreHolder()
    const discount = Math.floor(CORE_PRICE / 4)
    const charged = CORE_PRICE - discount
    await copyOrder({
      customerId: license.polarCustomerId,
      overrides: { discountAmount: discount, netAmount: charged - includedTax(charged), totalAmount: charged },
    })

    await expect(upgradePrice({ license, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({ credit: charged })
  })

  it("charges a regional buyer the regional price of the higher tier less the regional price paid", async () => {
    const license = coreHolder()
    const paid = regionalPrice(LICENSE.TIER.CORE)
    await copyOrder({ customerId: license.polarCustomerId, overrides: { netAmount: paid, subtotalAmount: paid, totalAmount: paid } })
    const price = regionalPrice(LICENSE.TIER.AGENCY)
    vi.mocked(getRequest).mockReturnValue(new Request(TESTING.APP_URL, { headers: { [HTTP.HEADER.COUNTRY]: REGIONAL_COUNTRY } }))

    await expect(upgradePrice({ license, tier: LICENSE.TIER.AGENCY })).resolves.toMatchObject({
      amount: price - paid,
      credit: paid,
      price,
    })
  })

  it("asks nothing when less than Polar's minimum price is left to pay", async () => {
    const license = coreHolder()
    const almost = COMPLETE_PRICE - POLAR.PRICE.MINIMUM_AMOUNT + 1
    await copyOrder({ customerId: license.polarCustomerId, overrides: { netAmount: almost, subtotalAmount: almost, totalAmount: almost } })

    await expect(upgradePrice({ license, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({ amount: 0 })
  })

  it("charges Polar's minimum price when exactly that much is left to pay", async () => {
    const license = coreHolder()
    const paid = COMPLETE_PRICE - POLAR.PRICE.MINIMUM_AMOUNT
    await copyOrder({ customerId: license.polarCustomerId, overrides: { netAmount: paid, subtotalAmount: paid, totalAmount: paid } })

    await expect(upgradePrice({ license, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({
      amount: POLAR.PRICE.MINIMUM_AMOUNT,
    })
  })
})

const copyWithoutAmounts = async (license: ReturnType<typeof coreHolder>) => {
  const live = createPolarOrder({
    externalCustomerId: license.polarCustomerId,
    overrides: { discount_amount: POLAR.PRICE.MINIMUM_AMOUNT, net_amount: CORE_PRICE - POLAR.PRICE.MINIMUM_AMOUNT, refunded_amount: 1 },
    productId: POLAR_PRODUCT_IDS[LICENSE.TIER.CORE],
  })
  await copyOrder({
    customerId: license.polarCustomerId,
    overrides: {
      discountAmount: null,
      id: live.id,
      netAmount: null,
      refundedTaxAmount: null,
      subtotalAmount: null,
    },
  })
}

describe("the price of an upgrade from an order copied before the copy kept its amounts", () => {
  it("reads that order's amounts from Polar until the backfill has copied them", async () => {
    const license = coreHolder()
    await copyWithoutAmounts(license)

    await expect(upgradePrice({ license, tier: LICENSE.TIER.COMPLETE })).resolves.toMatchObject({
      credit: CORE_PRICE - POLAR.PRICE.MINIMUM_AMOUNT - 1,
    })
  })

  it("fails rather than credit less than was paid while Polar cannot answer", async () => {
    const license = coreHolder()
    await copyWithoutAmounts(license)
    revokePolarScope(POLAR.SCOPE.ORDERS)

    await expect(upgradePrice({ license, tier: LICENSE.TIER.COMPLETE })).rejects.toThrow(PolarClientError)
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR.SCOPE.ORDERS} scope`)])
  })
})
