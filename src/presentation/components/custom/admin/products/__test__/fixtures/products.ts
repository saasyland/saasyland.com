import type { QueryClient } from "@tanstack/react-query"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { polarProductsQuery } from "~/src/integrations/polar/polar.products"
import type { Polar } from "~/src/integrations/polar/polar.types"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

export const adminPolarProduct = (overrides: Partial<Polar["catalogueProduct"]> = {}): Polar["catalogueProduct"] => ({
  description: "The starter with every module",
  id: "prod_core",
  licenseKeys: [{ activations: 3, id: "benefit_core" }],
  name: "Core",
  polarUrl: "https://sandbox.polar.sh/dashboard/saasyland/products/prod_core",
  prices: [{ amountType: POLAR.PRICE.TYPE.FIXED, id: "price_core", money: { amount: 249, currency: DEFAULT_CURRENCY.CODE } }],
  recurrence: undefined,
  status: POLAR.PRODUCT.STATUS.PUBLIC,
  statusLocked: false,
  visibility: POLAR.PRODUCT.STATUS.PUBLIC,
  ...overrides,
})

export const seedProductsQueries = (queryClient: QueryClient): void => {
  queryClient.setQueryData(polarProductsQuery.queryKey, { outcome: READ_OUTCOME.READY, products: [adminPolarProduct()] })
  queryClient.setQueryData(productSalesQuery.queryKey, { products: [] })
}
