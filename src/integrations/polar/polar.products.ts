import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions, queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { askPolar } from "~/src/integrations/polar/polar.errors"
import { polarDashboardUrl } from "~/src/integrations/polar/polar.utils"
import { polarZodSchemas } from "~/src/integrations/polar/polar.zod"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { AppError } from "~/src/modules/_core/utils/errors"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { hasOwnCheckout } from "~/src/modules/order/order.checkout"
import { moneyOf } from "~/src/modules/order/order.server"
import type { Product } from "~/src/modules/product/product.types"
import { productZodSchemas } from "~/src/modules/product/product.zod"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

const cataloguePrice = (price: models.LegacyRecurringProductPrice | models.ProductPrice) => {
  if (price.amount_type === POLAR.PRICE.TYPE.FIXED) {
    return { amountType: price.amount_type, id: price.id, money: moneyOf({ code: price.price_currency, minorUnits: price.price_amount }) }
  }

  if (price.amount_type === POLAR.PRICE.TYPE.CUSTOM) {
    return { amountType: price.amount_type, id: price.id, money: moneyOf({ code: price.price_currency, minorUnits: price.minimum_amount }) }
  }

  return { amountType: price.amount_type, currency: fieldsZodSchemas.currencyCode.parse(price.price_currency), id: price.id }
}

const catalogueProduct = (product: models.Product) => ({
  description: polarZodSchemas.description.safeParse(product.description).data,
  id: product.id,
  licenseKeys: product.benefits.flatMap((benefit) =>
    benefit.type === POLAR.BENEFIT_TYPE.LICENSE_KEYS ? [{ activations: benefit.properties.activations?.limit, id: benefit.id }] : [],
  ),
  name: product.name,
  polarUrl: polarDashboardUrl({ path: [POLAR.PRODUCT.PATH, product.id], server: env.POLAR_SERVER }),
  prices: product.prices.filter(({ is_archived: isArchived }) => !isArchived).map((price) => cataloguePrice(price)),
  recurrence: polarZodSchemas.recurrence.safeParse({ count: product.recurring_interval_count, interval: product.recurring_interval }).data,
  status: product.is_archived ? POLAR.PRODUCT.STATUS.ARCHIVED : product.visibility,
  statusLocked: hasOwnCheckout(product.id),
  visibility: product.visibility,
})

const readCatalogue = async () => {
  const listed = await attemptAsync(() =>
    Array.fromAsync(
      polar.products.iterList({
        limit: POLAR.PAGE_SIZE,
        organization_id: env.POLAR_ORGANIZATION_ID,
        sorting: [POLAR.PRODUCT.SORTING.NAME],
      }),
    ),
  )

  if (listed.ok) {
    return { outcome: READ_OUTCOME.READY, products: listed.value.map((product) => catalogueProduct(product)) }
  }

  logger.error({ error: listed.error, event: LOG_EVENT.POLAR.PRODUCTS })

  return { outcome: READ_OUTCOME.UNAVAILABLE, products: [] }
}

export const getPolarProducts = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ product: ["read"] })])
  .handler(() => readCatalogue())

export const polarProductsQuery = queryOptions({
  queryFn: () => getPolarProducts(),
  queryKey: POLAR.PRODUCT.QUERY_KEY,
})

const refuseLockedStatus = (productId: string): void => {
  if (hasOwnCheckout(productId)) {
    throw new AppError(ERROR_CODES.FORBIDDEN)
  }
}

export const createPolarProduct = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ product: ["create"] })])
  .validator((input: Product["createProduct"]) => productZodSchemas.createProduct.parse(input))
  .handler(async ({ data: { description, name, price, visibility } }) => {
    const product = await polar.products.create({
      description,
      name,
      prices: [
        {
          amount_type: POLAR.FIXED_PRICE,
          price_amount: toMinorUnits({ amount: price, currency: DEFAULT_CURRENCY.CODE }),
          price_currency: POLAR.PRICE.CURRENCY,
        },
      ],
      visibility,
    })

    return { id: product.id }
  })

export const updatePolarProduct = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ product: ["update"] })])
  .validator((input: Product["updateProduct"]) => productZodSchemas.updateProduct.parse(input))
  .handler(async ({ data: { productId, ...fields } }) => {
    if (fields.visibility) {
      refuseLockedStatus(productId)
    }

    const product = await askPolar(() => polar.products.update(productId, fields))

    return { id: product.id }
  })

export const archivePolarProduct = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ product: ["delete"] })])
  .validator((input: Product["archiveProduct"]) => productZodSchemas.archiveProduct.parse(input))
  .handler(async ({ data: { archived, productId } }) => {
    refuseLockedStatus(productId)

    const product = await askPolar(() => polar.products.update(productId, { is_archived: archived }))

    return { id: product.id }
  })

export const createPolarProductMutation = mutationOptions({
  mutationFn: (data: Product["createProduct"]) => createPolarProduct({ data }),
  mutationKey: POLAR.PRODUCT.MUTATION_KEYS.CREATE,
})

export const updatePolarProductMutation = mutationOptions({
  mutationFn: (data: Product["updateProduct"]) => updatePolarProduct({ data }),
  mutationKey: POLAR.PRODUCT.MUTATION_KEYS.UPDATE,
})

export const archivePolarProductMutation = mutationOptions({
  mutationFn: (data: Product["archiveProduct"]) => archivePolarProduct({ data }),
  mutationKey: POLAR.PRODUCT.MUTATION_KEYS.ARCHIVE,
})
