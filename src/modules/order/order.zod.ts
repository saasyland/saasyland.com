import * as zod from "zod"

import { callbackPathSchema } from "~/src/integrations/better-auth/auth.zod"
import { POLAR_REFUND_REASON } from "~/src/integrations/polar/polar.constants"

import { COUNTRY_CODES } from "~/src/modules/_core/constants/country"
import {
  MAX_FILTER_VALUES,
  choiceOf,
  flagFilterField,
  paginationSchema,
  searchTextField,
  sortingOf,
} from "~/src/modules/_core/utils/pagination"
import { searchSchema } from "~/src/modules/_core/utils/search"
import { timeRangeSchema } from "~/src/modules/_core/utils/time-series"
import { countryCodeField, dateRangeField, idField, localeField, numberRangeField } from "~/src/modules/_core/utils/zod-fields"
import {
  CUSTOMER_SORT_COLUMNS,
  ORDER_REFUND_COMMENT_MAX_LENGTH,
  ORDER_REFUND_VALIDATION,
  ORDER_SORT_COLUMNS,
  ORDER_STATUSES,
} from "~/src/modules/order/order.constants"

import { searchParam } from "~/src/lib/search-params"

const orderFilters = zod.object({
  country: zod.array(countryCodeField).max(COUNTRY_CODES.length).optional(),
  customer: searchTextField.optional(),
  discount: idField.optional(),
  placedAt: dateRangeField.optional(),
  product: zod.array(idField).max(MAX_FILTER_VALUES).optional(),
  status: zod.array(choiceOf(ORDER_STATUSES)).max(ORDER_STATUSES.length).optional(),
  totalAmount: numberRangeField.optional(),
})

const customerFilters = zod.object({
  customer: searchTextField.optional(),
  emailVerified: flagFilterField.optional(),
  lastOrderAt: dateRangeField.optional(),
  orders: numberRangeField.optional(),
  signedUpAt: dateRangeField.optional(),
})

const getOrders = paginationSchema.extend({
  filters: orderFilters.default({}),
  search: searchTextField.default(""),
  sorting: sortingOf(ORDER_SORT_COLUMNS),
})

const getCustomers = paginationSchema.extend({
  filters: customerFilters.default({}),
  search: searchTextField.default(""),
  sorting: sortingOf(CUSTOMER_SORT_COLUMNS),
})

const getChurn = timeRangeSchema

const getCurrentOrderInvoice = zod.object({ orderId: idField })

const getOrder = zod.object({ orderId: idField })

const getRevenue = timeRangeSchema

const getSalesFunnel = timeRangeSchema

const getUserOrders = zod.object({ userId: idField })

const searchOrders = searchSchema

const refundOrder = zod.object({
  amount: zod.number({ error: ORDER_REFUND_VALIDATION.AMOUNT_RANGE }).positive(ORDER_REFUND_VALIDATION.AMOUNT_RANGE),
  comment: zod.string().trim().max(ORDER_REFUND_COMMENT_MAX_LENGTH, ORDER_REFUND_VALIDATION.COMMENT_TOO_LONG).optional(),
  orderId: idField,
  reason: zod.enum(POLAR_REFUND_REASON),
})

const startCheckout = zod.object({
  locale: localeField,
  productId: zod.uuid(),
  returnPath: callbackPathSchema,
  successPath: callbackPathSchema,
})

export const orderZodSchemas = {
  getChurn,
  getCurrentOrderInvoice,
  getCustomers,
  getOrder,
  getOrders,
  getRevenue,
  getSalesFunnel,
  getUserOrders,
  refundOrder,
  requestCurrentOrderInvoice: getCurrentOrderInvoice,
  searchOrders,
  startCheckout,
}

export const startedCheckoutSchema = zod.object({ checkoutId: zod.string(), url: zod.string() })

export const checkoutSearchSchema = zod.object({
  checkoutId: searchParam(zod.uuid()),
})
