import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { type PolarLicenseKeyBenefit, type PolarProduct, polarProduct } from "~/src/platform/testing/lib/polar"
import {
  type Endpoint,
  type EndpointCall,
  MAX_PAGE_SIZE,
  type Reply,
  type RequestSchema,
  found,
  invalid,
  notFound,
  resourceId,
  respond,
} from "~/src/platform/testing/mocks/polar-http"

import {
  POLAR_MINIMUM_PRICE_AMOUNT,
  POLAR_PRODUCT_NAME_MIN_LENGTH,
  POLAR_PRODUCT_SORTING,
  POLAR_PRODUCT_VISIBILITY,
  POLAR_SCOPE,
} from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

const AD_HOC_CURRENCY = "usd" satisfies models.PresentmentCurrency

export const POLAR_PRODUCTS_API = {
  PRODUCT: "/v1/products/:id",
  PRODUCTS: "/v1/products/",
} as const

const products = new Map<string, PolarProduct>()
const licenseKeyBenefits = new Map<string, PolarLicenseKeyBenefit>()

export const seedPolarProduct = (product: PolarProduct): void => {
  products.set(product.id, product)
}

export const seedPolarLicenseKeyBenefit = (benefit: PolarLicenseKeyBenefit): void => {
  for (const { id } of benefit.products) {
    licenseKeyBenefits.set(id, benefit)
  }
}

export const resetPolarProducts = (): void => {
  products.clear()
  licenseKeyBenefits.clear()
}

export const findPolarProduct = (productId: string): PolarProduct | undefined => products.get(productId)

export const polarProductOf = (productId: string): PolarProduct => found({ id: productId, kind: "product", value: products.get(productId) })

export const polarLicenseKeyBenefitOf = (productId: string): PolarLicenseKeyBenefit =>
  found({ id: productId, kind: "licence-key benefit of product", value: licenseKeyBenefits.get(productId) })

export const adHocPriceSchema = zod.strictObject({
  amount_type: zod.literal("fixed"),
  price_amount: zod.int().refine((amount) => amount === 0 || amount >= POLAR_MINIMUM_PRICE_AMOUNT, "below the minimum price"),
  price_currency: zod.literal(AD_HOC_CURRENCY),
})

const productsQuerySchema = zod.strictObject({
  is_archived: zod.stringbool().optional(),
  limit: zod.coerce.number().int().min(1).max(MAX_PAGE_SIZE),
  organization_id: zod.literal(env.POLAR_ORGANIZATION_ID),
  page: zod.coerce.number().int().min(1),
  sorting: zod.literal(POLAR_PRODUCT_SORTING.NAME),
})

const productNameSchema = zod.string().min(POLAR_PRODUCT_NAME_MIN_LENGTH)

const productCreateSchema = zod.strictObject({
  description: zod.string().nullable().optional(),
  name: productNameSchema,
  prices: zod.tuple([adHocPriceSchema]),
  visibility: zod.enum(POLAR_PRODUCT_VISIBILITY).optional(),
} satisfies RequestSchema<models.ProductCreateOneTime>)

const productUpdateSchema = zod.strictObject({
  description: zod.string().nullable().optional(),
  is_archived: zod.boolean().nullable().optional(),
  name: productNameSchema.nullable().optional(),
  visibility: zod.enum(POLAR_PRODUCT_VISIBILITY).nullable().optional(),
} satisfies RequestSchema<models.ProductUpdate>)

const withBenefit = (product: PolarProduct): models.Product => {
  const benefit = licenseKeyBenefits.get(product.id)

  return polarProduct({ benefits: benefit === undefined ? [] : [benefit], organizationId: env.POLAR_ORGANIZATION_ID, product })
}

const listProducts = ({ request }: EndpointCall) => {
  const query = productsQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!query.success) {
    return invalid({ issues: zod.prettifyError(query.error), location: "query" })
  }

  const { is_archived: archived, limit, page } = query.data
  const items = [...products.values()]
    .filter(({ isArchived = false }) => archived === undefined || isArchived === archived)
    .toSorted((first, second) => first.name.localeCompare(second.name))
    .map((product) => withBenefit(product))

  return respond({
    body: {
      items: items.slice((page - 1) * limit, page * limit),
      pagination: { max_page: Math.max(1, Math.ceil(items.length / limit)), total_count: items.length },
    } satisfies models.ListResourceProduct,
    status: HTTP_STATUS.OK,
  })
}

const productReply = ({ product, status }: { readonly product: PolarProduct; readonly status: number }): Reply =>
  respond({ body: withBenefit(product), status })

const createProduct = async ({ request }: EndpointCall) => {
  const body = productCreateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid({ issues: zod.prettifyError(body.error), location: "body" })
  }

  const { description, name, prices, visibility } = body.data
  const [price] = prices
  const product: PolarProduct = {
    ...(description !== undefined && description !== null && { description }),
    id: crypto.randomUUID(),
    name,
    price: { amount: price.price_amount, currency: price.price_currency },
    recurringInterval: null,
    ...(visibility !== undefined && { visibility }),
  }
  products.set(product.id, product)

  return productReply({ product, status: HTTP_STATUS.CREATED })
}

const updateProduct = async ({ match, request }: EndpointCall) => {
  const productId = resourceId(match)

  const body = productUpdateSchema.safeParse(await request.json())
  if (!body.success) {
    return invalid({ issues: zod.prettifyError(body.error), location: "body" })
  }

  const product = products.get(productId)
  if (product === undefined) {
    return notFound()
  }

  const { description, is_archived: isArchived, name, visibility } = body.data
  const updated: PolarProduct = {
    ...product,
    ...(description !== undefined && description !== null && { description }),
    ...(isArchived !== undefined && isArchived !== null && { isArchived }),
    ...(name !== undefined && name !== null && { name }),
    ...(visibility !== undefined && visibility !== null && { visibility }),
  }
  products.set(productId, updated)

  return productReply({ product: updated, status: HTTP_STATUS.OK })
}

export const POLAR_PRODUCT_ENDPOINTS: readonly Endpoint[] = [
  {
    method: "GET",
    pattern: new URLPattern({ pathname: POLAR_PRODUCTS_API.PRODUCTS }),
    respond: listProducts,
    scope: POLAR_SCOPE.PRODUCTS,
  },
  {
    method: "POST",
    pattern: new URLPattern({ pathname: POLAR_PRODUCTS_API.PRODUCTS }),
    respond: createProduct,
    scope: POLAR_SCOPE.PRODUCTS_WRITE,
  },
  {
    method: "PATCH",
    pattern: new URLPattern({ pathname: POLAR_PRODUCTS_API.PRODUCT }),
    respond: updateProduct,
    scope: POLAR_SCOPE.PRODUCTS_WRITE,
  },
]
