import type { QueryClient } from "@tanstack/react-query"

import { POLAR_PRICE_TYPE, POLAR_PRODUCT_STATUS, POLAR_PRODUCT_VISIBILITY } from "~/src/integrations/polar/polar.constants"
import { type PolarCatalogueProduct, polarProductsQuery } from "~/src/integrations/polar/polar.products"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

export const adminPolarProduct = (overrides: Partial<PolarCatalogueProduct> = {}): PolarCatalogueProduct => ({
  description: "The starter with every module",
  id: "prod_core",
  licenseKeys: [{ activations: 3, id: "benefit_core" }],
  name: "Core",
  polarUrl: "https://sandbox.polar.sh/dashboard/saasyland/products/prod_core",
  prices: [{ amountType: POLAR_PRICE_TYPE.FIXED, id: "price_core", money: { amount: 249, currency: DEFAULT_CURRENCY_CODE } }],
  recurrence: undefined,
  status: POLAR_PRODUCT_STATUS.PUBLIC,
  statusLocked: false,
  visibility: POLAR_PRODUCT_VISIBILITY.PUBLIC,
  ...overrides,
})

export const seedProductsQueries = (queryClient: QueryClient): void => {
  queryClient.setQueryData(polarProductsQuery.queryKey, { outcome: READ_OUTCOME.READY, products: [adminPolarProduct()] })
  queryClient.setQueryData(productSalesQuery.queryKey, { products: [] })
}
