import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { POLAR_DASHBOARD_HOSTS, polarServerOf } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import {
  archivePolarProductMutation,
  createPolarProductMutation,
  polarProductsQuery,
  updatePolarProductMutation,
} from "~/src/integrations/polar/polar.products"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { PRODUCT } from "~/src/modules/product/product.constants"
import { productZodSchemas } from "~/src/modules/product/product.zod"

import { present } from "~/src/lib/testing/lib/present"
import { executeMutation, executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"
import { revokePolarScope, seedPolarCatalogue } from "~/src/lib/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

const ADMIN_ID = "01900000-0000-7000-8000-000000000061"
const CREATED_AT = "2026-11-01T00:00:00.000Z"

const price = ({ id, productId }: { readonly id: string; readonly productId: models.Product["id"] }) => ({
  created_at: CREATED_AT,
  id,
  is_archived: false,
  modified_at: null,
  price_currency: POLAR.PRICE.CURRENCY,
  product_id: productId,
  source: "catalog" as const,
  tax_behavior: null,
})

const KIT: Testing["polarProduct"] = {
  benefits: [
    {
      created_at: CREATED_AT,
      deletable: true,
      description: "Private Discord channel",
      id: "benefit-kit-discord",
      is_deleted: false,
      metadata: {},
      modified_at: null,
      organization_id: "organization",
      properties: { note: null },
      selectable: true,
      type: POLAR.BENEFIT_TYPE.CUSTOM,
      visibility: "public",
      visibility_configurable: false,
    },
  ],
  description: "Every module of the kit",
  id: "00000000-0000-4000-8000-0000000000f1",
  name: "Catalogue kit",
  price: { amount: 4900, currency: POLAR.PRICE.CURRENCY },
  prices: [
    {
      ...price({ id: "price-kit", productId: "00000000-0000-4000-8000-0000000000f1" }),
      amount_type: POLAR.PRICE.TYPE.FIXED,
      price_amount: 4900,
    },
    {
      ...price({ id: "price-kit-euro", productId: "00000000-0000-4000-8000-0000000000f1" }),
      amount_type: POLAR.PRICE.TYPE.FIXED,
      price_amount: 4500,
      price_currency: TESTING.POLAR_CURRENCY.EURO,
    },
    {
      ...price({ id: "price-kit-old", productId: "00000000-0000-4000-8000-0000000000f1" }),
      amount_type: POLAR.PRICE.TYPE.FIXED,
      is_archived: true,
      price_amount: 3900,
    },
  ],
  recurringInterval: null,
}

const PLAN: Testing["polarProduct"] = {
  description: "   ",
  id: "00000000-0000-4000-8000-0000000000f2",
  name: "Catalogue plan",
  price: { amount: 1900, currency: POLAR.PRICE.CURRENCY },
  recurringInterval: POLAR.RECURRING_INTERVAL.MONTH,
  visibility: POLAR.PRODUCT.STATUS.PRIVATE,
}

const TIP: Testing["polarProduct"] = {
  id: "00000000-0000-4000-8000-0000000000f3",
  name: "Catalogue tip",
  price: { amount: 500, currency: POLAR.PRICE.CURRENCY },
  prices: [
    {
      ...price({ id: "price-tip", productId: "00000000-0000-4000-8000-0000000000f3" }),
      amount_type: POLAR.PRICE.TYPE.CUSTOM,
      maximum_amount: null,
      minimum_amount: 500,
      preset_amount: null,
    },
  ],
  recurringInterval: null,
  visibility: POLAR.PRODUCT.STATUS.DRAFT,
}

const SEATS: Testing["polarProduct"] = {
  id: "00000000-0000-4000-8000-0000000000f4",
  isArchived: true,
  name: "Catalogue seats",
  price: { amount: 900, currency: POLAR.PRICE.CURRENCY },
  prices: [
    {
      ...price({ id: "price-seats", productId: "00000000-0000-4000-8000-0000000000f4" }),
      amount_type: POLAR.PRICE.TYPE.SEAT_BASED,
      seat_tiers: { maximum_seats: null, minimum_seats: 1, tiers: [{ min_seats: 1, price_per_seat: 900 }] },
    } satisfies models.ProductPriceSeatBased,
  ],
  recurringInterval: POLAR.RECURRING_INTERVAL.YEAR,
}

const TIER: Testing["polarProduct"] = {
  description: "The tier the pricing page sells",
  id: env.POLAR_PRODUCT_ID_CORE,
  name: "Catalogue tier",
  price: { amount: 24_900, currency: POLAR.PRICE.CURRENCY },
  recurringInterval: null,
}

const SEEDED = [KIT, PLAN, TIP, SEATS]

const MISSING_PRODUCT_ID = "00000000-0000-4000-8000-0000000000ff"

const dashboardUrl = (productId: models.Product["id"]): string =>
  `https://${POLAR_DASHBOARD_HOSTS[polarServerOf(env.POLAR_SERVER)]}/dashboard/${POLAR.ORGANIZATION_SLUG}/products/${productId}`

const catalogueProduct = async (name: string) => {
  const { products } = await executeQuery(polarProductsQuery)

  return products.find((product) => product.name === name)
}

const seededProducts = async (ids: readonly string[]) => {
  const { outcome, products } = await executeQuery(polarProductsQuery)

  return { outcome, products: products.filter(({ id }) => ids.includes(id)) }
}

beforeEach(() => {
  seedPolarCatalogue({
    licenseKeyBenefits: [
      { activationLimit: 3, id: "benefit-kit", prefix: "KIT", products: [KIT] },
      { activationLimit: null, id: "benefit-plan", prefix: "PLAN", products: [PLAN] },
    ],
    products: [...SEEDED, TIER],
  })
  signInAs({ id: ADMIN_ID, role: AUTH.ROLE.ADMIN })
})

describe("the catalogue of the organisation", () => {
  it("lists every product of the organisation by name, with its current prices, licence keys and no other benefit, billing period, status and Polar page", async () => {
    await expect(seededProducts(SEEDED.map(({ id }) => id))).resolves.toStrictEqual({
      outcome: READ_OUTCOME.READY,
      products: [
        {
          description: "Every module of the kit",
          id: KIT.id,
          licenseKeys: [{ activations: 3, id: "benefit-kit" }],
          name: KIT.name,
          polarUrl: dashboardUrl(KIT.id),
          prices: [
            { amountType: POLAR.PRICE.TYPE.FIXED, id: "price-kit", money: { amount: 49, currency: DEFAULT_CURRENCY.CODE } },
            { amountType: POLAR.PRICE.TYPE.FIXED, id: "price-kit-euro", money: { amount: 45, currency: TESTING.CURRENCY.EURO } },
          ],
          recurrence: undefined,
          status: POLAR.PRODUCT.STATUS.PUBLIC,
          statusLocked: false,
          visibility: POLAR.PRODUCT.STATUS.PUBLIC,
        },
        {
          description: undefined,
          id: PLAN.id,
          licenseKeys: [{ activations: undefined, id: "benefit-plan" }],
          name: PLAN.name,
          polarUrl: dashboardUrl(PLAN.id),
          prices: [{ amountType: POLAR.PRICE.TYPE.FIXED, id: `${PLAN.id}-price`, money: { amount: 19, currency: DEFAULT_CURRENCY.CODE } }],
          recurrence: { count: 1, interval: POLAR.RECURRING_INTERVAL.MONTH },
          status: POLAR.PRODUCT.STATUS.PRIVATE,
          statusLocked: false,
          visibility: POLAR.PRODUCT.STATUS.PRIVATE,
        },
        {
          description: undefined,
          id: SEATS.id,
          licenseKeys: [],
          name: SEATS.name,
          polarUrl: dashboardUrl(SEATS.id),
          prices: [{ amountType: POLAR.PRICE.TYPE.SEAT_BASED, currency: DEFAULT_CURRENCY.CODE, id: "price-seats" }],
          recurrence: { count: 1, interval: POLAR.RECURRING_INTERVAL.YEAR },
          status: POLAR.PRODUCT.STATUS.ARCHIVED,
          statusLocked: false,
          visibility: POLAR.PRODUCT.STATUS.PUBLIC,
        },
        {
          description: undefined,
          id: TIP.id,
          licenseKeys: [],
          name: TIP.name,
          polarUrl: dashboardUrl(TIP.id),
          prices: [{ amountType: POLAR.PRICE.TYPE.CUSTOM, id: "price-tip", money: { amount: 5, currency: DEFAULT_CURRENCY.CODE } }],
          recurrence: undefined,
          status: POLAR.PRODUCT.STATUS.DRAFT,
          statusLocked: false,
          visibility: POLAR.PRODUCT.STATUS.DRAFT,
        },
      ],
    })
  })

  it("reads every page Polar answers with", async () => {
    const many = Array.from({ length: POLAR.PAGE_SIZE + 1 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      name: `Bulk ${String(index).padStart(3, "0")}`,
      price: { amount: 1000, currency: POLAR.PRICE.CURRENCY },
      recurringInterval: null,
    }))
    seedPolarCatalogue({ licenseKeyBenefits: [], products: many })

    const { products } = await seededProducts(many.map(({ id }) => id))

    expect(products.map(({ name }) => name)).toStrictEqual(many.map(({ name }) => name))
  })

  it("says Polar is unavailable, and logs why, when the token cannot read the products", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue()
    revokePolarScope(POLAR.SCOPE.PRODUCTS)

    await expect(executeQuery(polarProductsQuery)).resolves.toStrictEqual({ outcome: READ_OUTCOME.UNAVAILABLE, products: [] })
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR.SCOPE.PRODUCTS} scope`)])
    expect(log).toHaveBeenCalledWith({ event: LOG_EVENT.POLAR.PRODUCTS }, expect.any(Error))
  })

  it("rejects a caller without the permission to read products", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: ADMIN_ID, role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(polarProductsQuery)).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })

  it("rejects a signed-out caller", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(null)

    await expect(executeQuery(polarProductsQuery)).rejects.toMatchObject({ code: ERROR_CODES.UNAUTHORIZED.code })
  })
})

describe("polar product changes", () => {
  it("marks the products the pricing page sells as locked", async () => {
    await expect(catalogueProduct(TIER.name)).resolves.toMatchObject({ id: TIER.id, statusLocked: true })
  })

  it("creates a one-time product with a fixed price in the store currency", async () => {
    const { id } = await executeMutation({
      options: createPolarProductMutation,
      variables: {
        description: " A one-time add-on ",
        name: " Catalogue add-on ",
        price: 19.5,
        visibility: POLAR.PRODUCT.STATUS.PRIVATE,
      },
    })

    await expect(catalogueProduct("Catalogue add-on")).resolves.toMatchObject({
      description: "A one-time add-on",
      id,
      prices: [{ amountType: POLAR.PRICE.TYPE.FIXED, money: { amount: 19.5, currency: DEFAULT_CURRENCY.CODE } }],
      recurrence: undefined,
      status: POLAR.PRODUCT.STATUS.PRIVATE,
      statusLocked: false,
    })
  })

  it.each([
    { field: { name: "ab" }, message: POLAR.PRODUCT.VALIDATION.NAME_TOO_SHORT },
    { field: { description: "  " }, message: POLAR.PRODUCT.VALIDATION.DESCRIPTION_REQUIRED },
    { field: { price: PRODUCT.POLAR_MINIMUM_PRICE / 2 }, message: POLAR.PRODUCT.VALIDATION.PRICE_TOO_LOW },
    { field: { price: Number.NaN }, message: POLAR.PRODUCT.VALIDATION.PRICE_TOO_LOW },
  ])("refuses to create a product when $message", async ({ field, message }) => {
    const product = { description: "An add-on", name: "Catalogue add-on", price: 19, visibility: POLAR.PRODUCT.STATUS.PUBLIC, ...field }

    expect(productZodSchemas.createProduct.safeParse(product).error?.issues.map((issue) => issue.message)).toStrictEqual([message])
    await expect(executeMutation({ options: createPolarProductMutation, variables: product })).rejects.toThrow(
      ERROR_CODES.VALIDATION_ERROR.code,
    )
  })

  it("renames, describes and hides a product in Polar", async () => {
    await expect(
      executeMutation({
        options: updatePolarProductMutation,
        variables: {
          description: "Every module, renamed",
          name: "Catalogue kit, renamed",
          productId: KIT.id,
          visibility: POLAR.PRODUCT.STATUS.DRAFT,
        },
      }),
    ).resolves.toStrictEqual({ id: KIT.id })

    await expect(catalogueProduct("Catalogue kit, renamed")).resolves.toMatchObject({
      description: "Every module, renamed",
      status: POLAR.PRODUCT.STATUS.DRAFT,
      visibility: POLAR.PRODUCT.STATUS.DRAFT,
    })
  })

  it("edits the text of a locked product and keeps its status", async () => {
    await executeMutation({
      options: updatePolarProductMutation,
      variables: { description: "The tier, described again", name: TIER.name, productId: TIER.id },
    })

    await expect(catalogueProduct(TIER.name)).resolves.toMatchObject({
      description: "The tier, described again",
      status: POLAR.PRODUCT.STATUS.PUBLIC,
    })
  })

  it("refuses to change the status of a locked product", async () => {
    await expect(
      executeMutation({
        options: updatePolarProductMutation,
        variables: {
          description: present(TIER.description),
          name: TIER.name,
          productId: TIER.id,
          visibility: POLAR.PRODUCT.STATUS.DRAFT,
        },
      }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
    await expect(
      executeMutation({ options: archivePolarProductMutation, variables: { archived: true, productId: TIER.id } }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })

  it("archives a product and restores it", async () => {
    await executeMutation({ options: archivePolarProductMutation, variables: { archived: true, productId: PLAN.id } })

    await expect(catalogueProduct(PLAN.name)).resolves.toMatchObject({
      status: POLAR.PRODUCT.STATUS.ARCHIVED,
      visibility: POLAR.PRODUCT.STATUS.PRIVATE,
    })

    await executeMutation({ options: archivePolarProductMutation, variables: { archived: false, productId: PLAN.id } })

    await expect(catalogueProduct(PLAN.name)).resolves.toMatchObject({ status: POLAR.PRODUCT.STATUS.PRIVATE })
  })

  it("says a product Polar no longer has is not found", async () => {
    await expect(
      executeMutation({ options: archivePolarProductMutation, variables: { archived: true, productId: MISSING_PRODUCT_ID } }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it("passes on any other refusal from Polar", async () => {
    revokePolarScope(POLAR.SCOPE.PRODUCTS_WRITE)

    await expect(
      executeMutation({
        options: updatePolarProductMutation,
        variables: { description: "Every module", name: KIT.name, productId: KIT.id },
      }),
    ).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR.code)
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR.SCOPE.PRODUCTS_WRITE} scope`)])
  })

  it.each([
    {
      mutation: () =>
        executeMutation({
          options: createPolarProductMutation,
          variables: {
            description: "An add-on",
            name: "Add-on",
            price: 19,
            visibility: POLAR.PRODUCT.STATUS.PUBLIC,
          },
        }),
    },
    {
      mutation: () =>
        executeMutation({
          options: updatePolarProductMutation,
          variables: { description: "Every module", name: KIT.name, productId: KIT.id },
        }),
    },
    { mutation: () => executeMutation({ options: archivePolarProductMutation, variables: { archived: true, productId: KIT.id } }) },
  ])("refuses a change from a caller who may only read products", async ({ mutation }) => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: ADMIN_ID, role: AUTH.ROLE.CUSTOMER }))

    await expect(mutation()).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})
