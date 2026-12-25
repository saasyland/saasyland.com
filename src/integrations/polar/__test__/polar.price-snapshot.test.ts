import { env } from "cloudflare:workers"

import { describe, expect, it } from "vite-plus/test"

import type { PolarProduct } from "~/src/platform/testing/lib/polar"
import { revokePolarScope, seedPolarCatalogue, setPolarProductPrice } from "~/src/platform/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { POLAR_DISCOUNT_METADATA, POLAR_PRICE_TYPE, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"
import { type PriceSnapshot, readPriceSnapshot, regionalDiscountFor } from "~/src/integrations/polar/polar.price-snapshot"
import { readOrFetchPriceSnapshot, refreshPriceSnapshot } from "~/src/integrations/polar/polar.prices"

const SNAPSHOT_KEY = "polar:prices"
const CREATED_AT = "2026-11-01T00:00:00.000Z"

const product = ({ id, overrides = {} }: { readonly id: string; readonly overrides?: Partial<PolarProduct> }): PolarProduct => ({
  id,
  name: id,
  price: { amount: 1500, currency: "EUR" },
  recurringInterval: null,
  ...overrides,
})

const KIT = product({ id: "kit", overrides: { price: { amount: 4900, currency: "usd" } } })

const BAND = {
  basisPoints: 3000,
  id: "regional-band",
  metadata: { [POLAR_DISCOUNT_METADATA.REGIONAL_COUNTRIES]: "PL,BR" },
  name: "Regional band",
  products: [KIT],
}

const STORED: PriceSnapshot = {
  products: [{ amount: 100, currency: "USD", id: "stored-product" }],
  regionalDiscounts: [],
}

describe("the Polar price snapshot", () => {
  it("reads the snapshot the KV namespace holds without asking Polar", async () => {
    await env.CACHE.put(SNAPSHOT_KEY, JSON.stringify(STORED))
    revokePolarScope(POLAR_SCOPE.PRODUCTS)

    await expect(readPriceSnapshot()).resolves.toStrictEqual(STORED)
  })

  it("finds no snapshot on a miss, and neither asks Polar nor writes the namespace", async () => {
    revokePolarScope(POLAR_SCOPE.PRODUCTS)

    await expect(readPriceSnapshot()).resolves.toBeUndefined()
    await expect(env.CACHE.get(SNAPSHOT_KEY)).resolves.toBeNull()
    expect(takeProviderRefusals()).toStrictEqual([])
  })

  it("reads Polar, keeps the first fixed price of each product and every regional discount, and stores them", async () => {
    seedPolarCatalogue({ discounts: [BAND], licenseKeyBenefits: [], products: [KIT] })

    const snapshot = await refreshPriceSnapshot()

    expect(snapshot.products).toContainEqual({ amount: 4900, currency: "USD", id: KIT.id })
    expect(snapshot.regionalDiscounts).toContainEqual({ basisPoints: 3000, countries: ["PL", "BR"], productIds: [KIT.id] })
    await expect(env.CACHE.get(SNAPSHOT_KEY, "json")).resolves.toStrictEqual(snapshot)
  })

  it("reads a stored snapshot whose shape no longer matches as a miss, until a refresh replaces it", async () => {
    await env.CACHE.put(SNAPSHOT_KEY, JSON.stringify({ products: "old" }))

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

    expect(snapshot?.products).toContainEqual({ amount: 3900, currency: "USD", id: KIT.id })
  })

  it("leaves out archived products, products without a fixed price and discounts that are not regional", async () => {
    const free = product({
      id: "free-product",
      overrides: {
        prices: [
          {
            amount_type: POLAR_PRICE_TYPE.CUSTOM,
            created_at: CREATED_AT,
            id: "free-product-price",
            is_archived: false,
            maximum_amount: null,
            minimum_amount: 0,
            modified_at: null,
            preset_amount: null,
            price_currency: "eur",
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
          metadata: { [POLAR_DISCOUNT_METADATA.REGIONAL_COUNTRIES]: "fr, XX ,de" },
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
    revokePolarScope(POLAR_SCOPE.DISCOUNTS)

    await expect(refreshPriceSnapshot()).rejects.toThrow("insufficient_scope")
    await expect(env.CACHE.get(SNAPSHOT_KEY)).resolves.toBeNull()
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it("gives the stored snapshot to a reader that needs prices, without asking Polar", async () => {
    await env.CACHE.put(SNAPSHOT_KEY, JSON.stringify(STORED))
    revokePolarScope(POLAR_SCOPE.PRODUCTS)

    await expect(readOrFetchPriceSnapshot()).resolves.toStrictEqual(STORED)
  })

  it("reads Polar on a miss for a reader that needs prices, and leaves the write to the refresh", async () => {
    seedPolarCatalogue({ licenseKeyBenefits: [], products: [KIT] })

    const snapshot = await readOrFetchPriceSnapshot()

    expect(snapshot.products).toContainEqual({ amount: 4900, currency: "USD", id: KIT.id })
    await expect(env.CACHE.get(SNAPSHOT_KEY)).resolves.toBeNull()
  })

  it("throws for a reader that needs prices when no snapshot is stored and Polar refuses", async () => {
    revokePolarScope(POLAR_SCOPE.PRODUCTS)

    await expect(readOrFetchPriceSnapshot()).rejects.toThrow("insufficient_scope")
    expect(takeProviderRefusals()).toHaveLength(1)
  })
})

describe("a regional discount", () => {
  const snapshot: PriceSnapshot = {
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
