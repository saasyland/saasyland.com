import { env } from "cloudflare:workers"

import { PolarClientError } from "@polar-sh/sdk"
import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import * as zod from "zod"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"
import {
  POLAR_BENEFIT_TYPE,
  POLAR_FIXED_PRICE,
  POLAR_MINIMUM_PRICE_AMOUNT,
  POLAR_PAGE_SIZE,
  POLAR_PRICE_CURRENCY,
  POLAR_PRICE_TYPE,
  POLAR_PRODUCT_NAME_MIN_LENGTH,
  POLAR_PRODUCT_SORTING,
  POLAR_PRODUCT_STATUS,
  POLAR_PRODUCT_VISIBILITY,
  POLAR_RECURRING_INTERVAL,
  polarDashboardUrl,
} from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { fromMinorUnits, toMinorUnits } from "~/src/modules/_core/constants/currency"
import { AppError, ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { currencyCodeField } from "~/src/modules/_core/utils/zod-fields"
import { hasOwnCheckout } from "~/src/modules/order/order.checkout"
import { POLAR_READ } from "~/src/modules/order/order.constants"
import { moneyOf } from "~/src/modules/order/order.utils"

const POLAR_PRODUCTS_PATH = "products"

const descriptionSchema = zod.string().trim().nonempty()

const recurrenceSchema = zod.object({ count: zod.int().positive(), interval: zod.enum(POLAR_RECURRING_INTERVAL) })

const cataloguePrice = (price: models.LegacyRecurringProductPrice | models.ProductPrice) => {
  if (price.amount_type === POLAR_PRICE_TYPE.FIXED) {
    return { amountType: price.amount_type, id: price.id, money: moneyOf(price.price_amount, price.price_currency) }
  }

  if (price.amount_type === POLAR_PRICE_TYPE.CUSTOM) {
    return { amountType: price.amount_type, id: price.id, money: moneyOf(price.minimum_amount, price.price_currency) }
  }

  return { amountType: price.amount_type, currency: currencyCodeField.parse(price.price_currency), id: price.id }
}

const catalogueProduct = (product: models.Product) => ({
  description: descriptionSchema.safeParse(product.description).data,
  id: product.id,
  licenseKeys: product.benefits.flatMap((benefit) =>
    benefit.type === POLAR_BENEFIT_TYPE.LICENSE_KEYS ? [{ activations: benefit.properties.activations?.limit, id: benefit.id }] : [],
  ),
  name: product.name,
  polarUrl: polarDashboardUrl(env.POLAR_SERVER, POLAR_PRODUCTS_PATH, product.id),
  prices: product.prices.filter(({ is_archived: isArchived }) => !isArchived).map((price) => cataloguePrice(price)),
  recurrence: recurrenceSchema.safeParse({ count: product.recurring_interval_count, interval: product.recurring_interval }).data,
  status: product.is_archived ? POLAR_PRODUCT_STATUS.ARCHIVED : product.visibility,
  statusLocked: hasOwnCheckout(product.id),
  visibility: product.visibility,
})

const readCatalogue = async () => {
  try {
    const products = await Array.fromAsync(
      polar.products.iterList({
        limit: POLAR_PAGE_SIZE,
        organization_id: env.POLAR_ORGANIZATION_ID,
        sorting: [POLAR_PRODUCT_SORTING.NAME],
      }),
    )

    return { products: products.map((product) => catalogueProduct(product)), read: POLAR_READ.AVAILABLE }
  } catch (error) {
    console.error("[polar] the product catalogue could not be read", error)

    return { products: [], read: POLAR_READ.UNAVAILABLE }
  }
}

export const getPolarProducts = createServerFn({ method: "GET" })
  .middleware([authorized({ product: ["read"] })])
  .handler(() => readCatalogue())

export const POLAR_PRODUCTS_QUERY_KEY = ["polar", "getPolarProducts"]

export const polarProductsQuery = queryOptions({
  queryFn: () => getPolarProducts(),
  queryKey: POLAR_PRODUCTS_QUERY_KEY,
})

export const POLAR_PRODUCT_VALIDATION = {
  DESCRIPTION_REQUIRED: "descriptionRequired",
  NAME_TOO_SHORT: "nameTooShort",
  PRICE_TOO_LOW: "priceTooLow",
} as const

const productFieldsSchema = zod.object({
  description: zod.string().trim().nonempty(POLAR_PRODUCT_VALIDATION.DESCRIPTION_REQUIRED),
  name: zod.string().trim().min(POLAR_PRODUCT_NAME_MIN_LENGTH, POLAR_PRODUCT_VALIDATION.NAME_TOO_SHORT),
})

const productIdSchema = zod.string().trim().nonempty()

const visibilitySchema = zod.enum(POLAR_PRODUCT_VISIBILITY)

export const POLAR_PRODUCT_MINIMUM_PRICE = fromMinorUnits(POLAR_MINIMUM_PRICE_AMOUNT, DEFAULT_CURRENCY_CODE)

export const polarProductZodSchemas = {
  archiveProduct: zod.object({ archived: zod.boolean(), productId: productIdSchema }),
  createProduct: productFieldsSchema.extend({
    price: zod
      .number({ error: POLAR_PRODUCT_VALIDATION.PRICE_TOO_LOW })
      .min(POLAR_PRODUCT_MINIMUM_PRICE, POLAR_PRODUCT_VALIDATION.PRICE_TOO_LOW),
    visibility: visibilitySchema,
  }),
  updateProduct: productFieldsSchema.extend({ productId: productIdSchema, visibility: visibilitySchema.optional() }),
}

export interface PolarProducts {
  readonly archiveProduct: zod.input<typeof polarProductZodSchemas.archiveProduct>
  readonly createProduct: zod.input<typeof polarProductZodSchemas.createProduct>
  readonly updateProduct: zod.input<typeof polarProductZodSchemas.updateProduct>
}

const rethrowPolarError = (error: unknown): never => {
  if (error instanceof PolarClientError && error.statusCode === HTTP_STATUS.NOT_FOUND) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  throw error
}

const refuseLockedStatus = (productId: string): void => {
  if (hasOwnCheckout(productId)) {
    throw new AppError(ERROR_CODES.FORBIDDEN)
  }
}

export const createPolarProduct = createServerFn({ method: "POST" })
  .middleware([authorized({ product: ["create"] })])
  .validator((input: PolarProducts["createProduct"]) => polarProductZodSchemas.createProduct.parse(input))
  .handler(async ({ data: { description, name, price, visibility } }) => {
    const product = await polar.products
      .create({
        description,
        name,
        prices: [
          {
            amount_type: POLAR_FIXED_PRICE,
            price_amount: toMinorUnits(price, DEFAULT_CURRENCY_CODE),
            price_currency: POLAR_PRICE_CURRENCY,
          },
        ],
        visibility,
      })
      .catch(rethrowPolarError)

    return { id: product.id }
  })

export const updatePolarProduct = createServerFn({ method: "POST" })
  .middleware([authorized({ product: ["update"] })])
  .validator((input: PolarProducts["updateProduct"]) => polarProductZodSchemas.updateProduct.parse(input))
  .handler(async ({ data: { productId, visibility, ...fields } }) => {
    if (visibility !== undefined) {
      refuseLockedStatus(productId)
    }

    const product = await polar.products
      .update(productId, { ...fields, ...(visibility !== undefined && { visibility }) })
      .catch(rethrowPolarError)

    return { id: product.id }
  })

export const archivePolarProduct = createServerFn({ method: "POST" })
  .middleware([authorized({ product: ["delete"] })])
  .validator((input: PolarProducts["archiveProduct"]) => polarProductZodSchemas.archiveProduct.parse(input))
  .handler(async ({ data: { archived, productId } }) => {
    refuseLockedStatus(productId)

    const product = await polar.products.update(productId, { is_archived: archived }).catch(rethrowPolarError)

    return { id: product.id }
  })

const POLAR_PRODUCT_MUTATION_KEYS = {
  ARCHIVE: ["polar", "archivePolarProduct"],
  CREATE: ["polar", "createPolarProduct"],
  UPDATE: ["polar", "updatePolarProduct"],
} as const

export const createPolarProductMutation = mutationOptions({
  mutationFn: (data: PolarProducts["createProduct"]) => createPolarProduct({ data }),
  mutationKey: POLAR_PRODUCT_MUTATION_KEYS.CREATE,
})

export const updatePolarProductMutation = mutationOptions({
  mutationFn: (data: PolarProducts["updateProduct"]) => updatePolarProduct({ data }),
  mutationKey: POLAR_PRODUCT_MUTATION_KEYS.UPDATE,
})

export const archivePolarProductMutation = mutationOptions({
  mutationFn: (data: PolarProducts["archiveProduct"]) => archivePolarProduct({ data }),
  mutationKey: POLAR_PRODUCT_MUTATION_KEYS.ARCHIVE,
})

export type PolarCatalogue = Awaited<ReturnType<typeof getPolarProducts>>

export type PolarCatalogueProduct = PolarCatalogue["products"][number]

export type PolarCataloguePrice = PolarCatalogueProduct["prices"][number]
