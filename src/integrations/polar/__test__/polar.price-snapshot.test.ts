import { env } from "cloudflare:workers"

import { describe, expect, it, vi } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { readPriceSnapshot, regionalDiscountFor } from "~/src/integrations/polar/polar.price-snapshot"
import { readOrFetchPriceSnapshot, refreshPriceSnapshot } from "~/src/integrations/polar/polar.prices"
import type { Polar } from "~/src/integrations/polar/polar.types"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"

import { cacheValue } from "~/src/lib/testing/lib/cached-value"
import { revokePolarScope, seedPolarCatalogue, setPolarProductPrice } from "~/src/lib/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

const SNAPSHOT_KEY = "polar:prices"
const CREATED_AT = "2026-11-01T00:00:00.000Z"

const product = ({
  id,
  overrides = {},
}: {
  readonly id: string
  readonly overrides?: Partial<Testing["polarProduct"]>
}): Testing["polarProduct"] => ({
  id,
  name: id,
  price: { amount: 1500, currency: TESTING.CURRENCY.EURO },
  recurringInterval: null,
  ...overrides,
})

const KIT = product({ id: "kit", overrides: { price: { amount: 4900, currency: POLAR.PRICE.CURRENCY } } })

const BAND = {
  basisPoints: 3000,
  id: "regional-band",
  metadata: { [POLAR.DISCOUNT.METADATA.REGIONAL_COUNTRIES]: "PL,BR" },
  name: "Regional band",
  products: [KIT],
}

const STORED: Polar["priceSnapshot"] = {
  products: [{ amount: 100, currency: DEFAULT_CURRENCY.CODE, id: "stored-product" }],
  regionalDiscounts: [],
}

const storeSnapshot = (stored: object): Promise<void> => cacheValue({ key: SNAPSHOT_KEY, value: stored })

describe("the Polar price snapshot", () => {
  it("reads the snapshot the KV namespace holds without asking Polar", async () => {
    await storeSnapshot(STORED)
    revokePolarScope(POLAR.SCOPE.PRODUCTS)

    await expect(readPriceSnapshot()).resolves.toStrictEqual(STORED)
  })

  it("finds no snapshot on a miss, and neither asks Polar nor writes the namespace", async () => {
    revokePolarScope(POLAR.SCOPE.PRODUCTS)

    await expect(readPriceSnapshot()).resolves.toBeUndefined()
    await expect(env.CACHE.get(SNAPSHOT_KEY)).resolves.toBeNull()
    expect(takeProviderRefusals()).toStrictEqual([])
  })

  it("reads Polar, keeps the first fixed price of each product and every regional discount, and stores them", async () => {
    seedPolarCatalogue({ discounts: [BAND], licenseKeyBenefits: [], products: [KIT] })

    const snapshot = await refreshPriceSnapshot()

    expect(snapshot.products).toContainEqual({ amount: 4900, currency: DEFAULT_CURRENCY.CODE, id: KIT.id })
    expect(snapshot.regionalDiscounts).toContainEqual({ basisPoints: 3000, countries: ["PL", "BR"], productIds: [KIT.id] })
    await expect(env.CACHE.get(SNAPSHOT_KEY, "json")).resolves.toStrictEqual(snapshot)
  })

  it("reads a stored snapshot whose shape no longer matches as a miss, until a refresh replaces it", async () => {
    await storeSnapshot({ products: "old" })

    await expect(readPriceSnapshot()).resolves.toBeUndefined()

    await refreshPriceSnapshot()
    const snapshot = await readPriceSnapshot()

    expect(snapshot?.products.length).toBeGreaterThan(0)
  })

  it("refreshes the stored snapshot with the prices Polar holds now", async () => {
    seedPolarCatalogue({ licenseKeyBenefits: [], products: [KIT] })
    await refreshPriceSnapshot()
    setPolarProductPrice({ amount: 3900, productId: KIT.id })

    await refreshPriceSnapshot()
    const snapshot = await readPriceSnapshot()

    expect(snapshot?.products).toContainEqual({ amount: 3900, currency: DEFAULT_CURRENCY.CODE, id: KIT.id })
  })

  it("leaves out archived products, products without a fixed price and discounts that are not regional", async () => {
    const free = product({
      id: "free-product",
      overrides: {
        prices: [
          {
            amount_type: POLAR.PRICE.TYPE.CUSTOM,
            created_at: CREATED_AT,
            id: "free-product-price",
            is_archived: false,
            maximum_amount: null,
            minimum_amount: 0,
            modified_at: null,
            preset_amount: null,
            price_currency: TESTING.POLAR_CURRENCY.EURO,
            product_id: "free-product",
            source: "catalog",
            tax_behavior: null,
          },
        ],
      },
    })
    seedPolarCatalogue({
      discounts: [
        { basisPoints: 1000, id: "launch-code", metadata: {}, name: "Launch", products: [] },
        {
          basisPoints: 2500,
          id: "typo-band",
          metadata: { [POLAR.DISCOUNT.METADATA.REGIONAL_COUNTRIES]: "fr, XX ,de" },
          name: "Typo band",
          products: [],
        },
      ],
      licenseKeyBenefits: [],
      products: [product({ id: "archived-product", overrides: { isArchived: true } }), free],
    })

    const snapshot = await refreshPriceSnapshot()

    expect(snapshot.products.map(({ id }) => id)).not.toContain("archived-product")
    expect(snapshot.products.map(({ id }) => id)).not.toContain("free-product")
    expect(snapshot.regionalDiscounts).toContainEqual({ basisPoints: 2500, countries: ["FR", "DE"], productIds: [] })
    expect(snapshot.regionalDiscounts.map(({ basisPoints }) => basisPoints)).not.toContain(1000)
  })

  it("stores nothing, and throws, when Polar refuses a refresh", async () => {
    revokePolarScope(POLAR.SCOPE.DISCOUNTS)

    await expect(refreshPriceSnapshot()).rejects.toThrow("insufficient_scope")
    await expect(env.CACHE.get(SNAPSHOT_KEY)).resolves.toBeNull()
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it("gives the stored snapshot to a reader that needs prices, without asking Polar", async () => {
    await storeSnapshot(STORED)
    revokePolarScope(POLAR.SCOPE.PRODUCTS)

    await expect(readOrFetchPriceSnapshot()).resolves.toStrictEqual(STORED)
  })

  it("reads Polar on a miss for a reader that needs prices, and leaves the write to the refresh", async () => {
    seedPolarCatalogue({ licenseKeyBenefits: [], products: [KIT] })

    const snapshot = await readOrFetchPriceSnapshot()

    expect(snapshot.products).toContainEqual({ amount: 4900, currency: DEFAULT_CURRENCY.CODE, id: KIT.id })
    await expect(env.CACHE.get(SNAPSHOT_KEY)).resolves.toBeNull()
  })

  it("reads Polar for a reader that needs prices while KV does not answer, and logs the failure", async () => {
    const failure = new Error("KV GET failed: 503")
    vi.spyOn(env.CACHE, "get").mockRejectedValueOnce(failure)
    const logged = vi.spyOn(console, "error").mockReturnValue()
    seedPolarCatalogue({ licenseKeyBenefits: [], products: [KIT] })

    const snapshot = await readOrFetchPriceSnapshot()

    expect(snapshot.products).toContainEqual({ amount: 4900, currency: DEFAULT_CURRENCY.CODE, id: KIT.id })
    expect(logged.mock.calls).toStrictEqual([[{ event: LOG_EVENT.POLAR.PRICE_SNAPSHOT }, failure]])
  })

  it("throws for a reader that needs prices when no snapshot is stored and Polar refuses", async () => {
    revokePolarScope(POLAR.SCOPE.PRODUCTS)

    await expect(readOrFetchPriceSnapshot()).rejects.toThrow("insufficient_scope")
    expect(takeProviderRefusals()).toHaveLength(1)
  })
})

describe("a regional discount", () => {
  const snapshot: Polar["priceSnapshot"] = {
    products: [],
    regionalDiscounts: [
      { basisPoints: 3000, countries: ["PL"], productIds: ["core"] },
      { basisPoints: 2000, countries: ["PT"], productIds: [] },
    ],
  }

  it.each([
    { country: "PL", expected: 3000, productId: "core" },
    { country: "PL", expected: undefined, productId: "agency" },
    { country: "PT", expected: 2000, productId: "agency" },
    { country: "US", expected: undefined, productId: "core" },
    { country: undefined, expected: undefined, productId: "core" },
  ])("applies to $productId in $country: $expected", ({ country, expected, productId }) => {
    expect(regionalDiscountFor({ country, productId, snapshot })?.basisPoints).toBe(expected)
  })
})
