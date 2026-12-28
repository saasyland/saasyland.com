import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Testing } from "~/src/modules/_core/types/testing"
import { polarDoubleZodSchemas } from "~/src/modules/_core/zod/polar-double"

import { polarProduct } from "~/src/lib/testing/lib/polar"
import { missing, notFound, readsBody, readsQuery, resourceId, respond, respondPage } from "~/src/lib/testing/mocks/polar-http"

export const POLAR_PRODUCTS_API = {
  PRODUCT: "/v1/products/:id",
  PRODUCTS: "/v1/products/",
} as const

const products = new Map<string, Testing["polarProduct"]>()
const licenseKeyBenefits = new Map<string, Testing["polarLicenseKeyBenefit"]>()

export const seedPolarProduct = (product: Testing["polarProduct"]): void => {
  products.set(product.id, product)
}

export const seedPolarLicenseKeyBenefit = (benefit: Testing["polarLicenseKeyBenefit"]): void => {
  for (const { id } of benefit.products) {
    licenseKeyBenefits.set(id, benefit)
  }
}

export const resetPolarProducts = (): void => {
  products.clear()
  licenseKeyBenefits.clear()
}

export const findPolarProduct = (productId: string): Testing["polarProduct"] | undefined => products.get(productId)

export const polarProductOf = (productId: string): Testing["polarProduct"] =>
  products.get(productId) ?? missing({ id: productId, kind: "product" })

export const polarLicenseKeyBenefitOf = (productId: string): Testing["polarLicenseKeyBenefit"] =>
  licenseKeyBenefits.get(productId) ?? missing({ id: productId, kind: "licence-key benefit of product" })

const withBenefit = (product: Testing["polarProduct"]): models.Product => {
  const benefit = licenseKeyBenefits.get(product.id)

  return polarProduct({ benefits: benefit ? [benefit] : [], organizationId: env.POLAR_ORGANIZATION_ID, product })
}

const listProducts = readsQuery({
  answer: ({ data: { is_archived: archived, limit, page } }) => {
    const items = [...products.values()]
      .filter(({ isArchived = false }) => isArchived === (archived ?? isArchived))
      .toSorted((first, second) => first.name.localeCompare(second.name))
      .map((product) => withBenefit(product))

    return respondPage({ items, limit, page })
  },

  schema: polarDoubleZodSchemas.productsQuery,
})

const productResponse = ({ product, status }: { readonly product: Testing["polarProduct"]; readonly status: number }): Response =>
  respond({ body: withBenefit(product), status })

const createProduct = readsBody({
  answer: ({
    data: {
      prices: [price],
      ...details
    },
  }) => {
    const product: Testing["polarProduct"] = {
      ...details,
      id: crypto.randomUUID(),
      price: { amount: price.price_amount, currency: price.price_currency },
      recurringInterval: null,
    }
    products.set(product.id, product)

    return productResponse({ product, status: HTTP.STATUS.CREATED })
  },

  schema: polarDoubleZodSchemas.productCreate,
})

const updateProduct = readsBody({
  answer: ({ data: { description, is_archived: isArchived, name, visibility }, match }) => {
    const productId = resourceId(match)

    const product = products.get(productId)
    if (product) {
      const updated: Testing["polarProduct"] = {
        ...product,
        description: description ?? product.description ?? null,
        isArchived: isArchived ?? product.isArchived ?? false,
        name: name ?? product.name,
        visibility: visibility ?? product.visibility ?? POLAR.PRODUCT.STATUS.PUBLIC,
      }
      products.set(productId, updated)

      return productResponse({ product: updated, status: HTTP.STATUS.OK })
    }

    return notFound()
  },

  schema: polarDoubleZodSchemas.productUpdate,
})

export const POLAR_PRODUCT_ENDPOINTS: readonly Testing["endpoint"][] = [
  {
    method: HTTP.METHOD.GET,
    pattern: new URLPattern({ pathname: POLAR_PRODUCTS_API.PRODUCTS }),
    respond: listProducts,
    scope: POLAR.SCOPE.PRODUCTS,
  },
  {
    method: HTTP.METHOD.POST,
    pattern: new URLPattern({ pathname: POLAR_PRODUCTS_API.PRODUCTS }),
    respond: createProduct,
    scope: POLAR.SCOPE.PRODUCTS_WRITE,
  },
  {
    method: HTTP.METHOD.PATCH,
    pattern: new URLPattern({ pathname: POLAR_PRODUCTS_API.PRODUCT }),
    respond: updateProduct,
    scope: POLAR.SCOPE.PRODUCTS_WRITE,
  },
]
