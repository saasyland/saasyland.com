import { env } from "cloudflare:workers"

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
  POLAR_PRODUCTS_QUERY_KEY,
  POLAR_PRODUCT_NAME_MIN_LENGTH,
  POLAR_PRODUCT_SORTING,
  POLAR_PRODUCT_STATUS,
  POLAR_PRODUCT_VALIDATION,
  POLAR_PRODUCT_VISIBILITY,
  POLAR_RECURRING_INTERVAL,
} from "~/src/integrations/polar/polar.constants"
import { askPolar } from "~/src/integrations/polar/polar.errors"
import { polarDashboardUrl } from "~/src/integrations/polar/polar.utils"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { fromMinorUnits, toMinorUnits } from "~/src/modules/_core/utils/currency"
import { AppError } from "~/src/modules/_core/utils/errors"
import { currencyCodeField } from "~/src/modules/_core/utils/zod-fields"
import { hasOwnCheckout } from "~/src/modules/order/order.checkout"
import { moneyOf } from "~/src/modules/order/order.utils"

import { logger } from "~/src/lib/logger"
import { attemptAsync } from "~/src/lib/result"

const POLAR_PRODUCTS_PATH = "products"

const descriptionSchema = zod.string().trim().nonempty()

const recurrenceSchema = zod.object({ count: zod.int().positive(), interval: zod.enum(POLAR_RECURRING_INTERVAL) })

const cataloguePrice = (price: models.LegacyRecurringProductPrice | models.ProductPrice) => {
  if (price.amount_type === POLAR_PRICE_TYPE.FIXED) {
    return { amountType: price.amount_type, id: price.id, money: moneyOf({ code: price.price_currency, minorUnits: price.price_amount }) }
  }

  if (price.amount_type === POLAR_PRICE_TYPE.CUSTOM) {
    return { amountType: price.amount_type, id: price.id, money: moneyOf({ code: price.price_currency, minorUnits: price.minimum_amount }) }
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
  polarUrl: polarDashboardUrl({ path: [POLAR_PRODUCTS_PATH, product.id], server: env.POLAR_SERVER }),
  prices: product.prices.filter(({ is_archived: isArchived }) => !isArchived).map((price) => cataloguePrice(price)),
  recurrence: recurrenceSchema.safeParse({ count: product.recurring_interval_count, interval: product.recurring_interval }).data,
  status: product.is_archived ? POLAR_PRODUCT_STATUS.ARCHIVED : product.visibility,
  statusLocked: hasOwnCheckout(product.id),
  visibility: product.visibility,
})

const readCatalogue = async () => {
  const listed = await attemptAsync(() =>
    Array.fromAsync(
      polar.products.iterList({
        limit: POLAR_PAGE_SIZE,
        organization_id: env.POLAR_ORGANIZATION_ID,
        sorting: [POLAR_PRODUCT_SORTING.NAME],
      }),
    ),
  )

  if (listed.ok) {
    return { outcome: READ_OUTCOME.READY, products: listed.value.map((product) => catalogueProduct(product)) }
  }

  logger.error({ error: listed.error, event: LOG_EVENT.POLAR.PRODUCTS })

  return { outcome: READ_OUTCOME.UNAVAILABLE, products: [] }
}

export const getPolarProducts = createServerFn({ method: "GET" })
  .middleware([authorized({ product: ["read"] })])
  .handler(() => readCatalogue())

export const polarProductsQuery = queryOptions({
  queryFn: () => getPolarProducts(),
  queryKey: POLAR_PRODUCTS_QUERY_KEY,
})

const productFieldsSchema = zod.object({
  description: zod.string().trim().nonempty(POLAR_PRODUCT_VALIDATION.DESCRIPTION_REQUIRED),
  name: zod.string().trim().min(POLAR_PRODUCT_NAME_MIN_LENGTH, POLAR_PRODUCT_VALIDATION.NAME_TOO_SHORT),
})

const productIdSchema = zod.string().trim().nonempty()

const visibilitySchema = zod.enum(POLAR_PRODUCT_VISIBILITY)

export const POLAR_PRODUCT_MINIMUM_PRICE = fromMinorUnits({ currency: DEFAULT_CURRENCY_CODE, minorUnits: POLAR_MINIMUM_PRICE_AMOUNT })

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

const refuseLockedStatus = (productId: string): void => {
  if (hasOwnCheckout(productId)) {
    throw new AppError(ERROR_CODES.FORBIDDEN)
  }
}

export const createPolarProduct = createServerFn({ method: "POST" })
  .middleware([authorized({ product: ["create"] })])
  .validator((input: PolarProducts["createProduct"]) => polarProductZodSchemas.createProduct.parse(input))
  .handler(async ({ data: { description, name, price, visibility } }) => {
    const product = await polar.products.create({
      description,
      name,
      prices: [
        {
          amount_type: POLAR_FIXED_PRICE,
          price_amount: toMinorUnits({ amount: price, currency: DEFAULT_CURRENCY_CODE }),
          price_currency: POLAR_PRICE_CURRENCY,
        },
      ],
      visibility,
    })

    return { id: product.id }
  })

export const updatePolarProduct = createServerFn({ method: "POST" })
  .middleware([authorized({ product: ["update"] })])
  .validator((input: PolarProducts["updateProduct"]) => polarProductZodSchemas.updateProduct.parse(input))
  .handler(async ({ data: { productId, visibility, ...fields } }) => {
    if (visibility !== undefined) {
      refuseLockedStatus(productId)
    }

    const product = await askPolar(() => polar.products.update(productId, { ...fields, ...(visibility !== undefined && { visibility }) }))

    return { id: product.id }
  })

export const archivePolarProduct = createServerFn({ method: "POST" })
  .middleware([authorized({ product: ["delete"] })])
  .validator((input: PolarProducts["archiveProduct"]) => polarProductZodSchemas.archiveProduct.parse(input))
  .handler(async ({ data: { archived, productId } }) => {
    refuseLockedStatus(productId)

    const product = await askPolar(() => polar.products.update(productId, { is_archived: archived }))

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
