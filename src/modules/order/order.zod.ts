import * as zod from "zod"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { COUNTRIES } from "~/src/modules/_core/constants/country"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"
import { ORDER } from "~/src/modules/order/order.constants"
import type { order } from "~/src/modules/order/order.schema"

const orderFilters = zod.object({
  country: zod.array(fieldsZodSchemas.countryCode).max(COUNTRIES.length).optional(),
  customer: paginationZodSchemas.searchText.optional(),
  discount: fieldsZodSchemas.id.optional(),
  placedAt: fieldsZodSchemas.dateRange.optional(),
  product: zod.array(fieldsZodSchemas.id).max(PAGINATION.MAX_FILTER_VALUES).optional(),
  status: paginationZodSchemas.choicesFilter(ORDER.STATUSES).optional(),
  totalAmount: fieldsZodSchemas.numberRange.optional(),
})

const customerFilters = zod.object({
  customer: paginationZodSchemas.searchText.optional(),
  emailVerified: paginationZodSchemas.flagFilter.optional(),
  lastOrderAt: fieldsZodSchemas.dateRange.optional(),
  orders: fieldsZodSchemas.numberRange.optional(),
  signedUpAt: fieldsZodSchemas.dateRange.optional(),
})

const getOrders = paginationZodSchemas.gridRequest.extend({
  filters: orderFilters.default({}),
  sorting: paginationZodSchemas.sorting(ORDER.SORT_COLUMNS),
})

const getCustomers = paginationZodSchemas.gridRequest.extend({
  filters: customerFilters.default({}),
  sorting: paginationZodSchemas.sorting(ORDER.CUSTOMER_SORT_COLUMNS),
})

const orderIdInput = zod.object({ orderId: fieldsZodSchemas.id })

const refundOrder = zod.object({
  amount: zod.number({ error: ORDER.REFUND.VALIDATION.AMOUNT_RANGE }).positive(ORDER.REFUND.VALIDATION.AMOUNT_RANGE),
  comment: zod.string().trim().max(ORDER.REFUND.COMMENT_MAX_LENGTH, ORDER.REFUND.VALIDATION.COMMENT_TOO_LONG).exactOptional(),
  idempotencyKey: zod.uuid(),
  orderId: fieldsZodSchemas.id,
  reason: zod.enum(POLAR.REFUND.REASON),
})

const refundTerms = (refundable: number) =>
  refundOrder
    .omit({ idempotencyKey: true, orderId: true })
    .extend({ amount: refundOrder.shape.amount.max(refundable, ORDER.REFUND.VALIDATION.AMOUNT_RANGE) })

const mirroredDiscount = zod
  .object({
    currency: fieldsZodSchemas.currencyCode,
    discountAmount: zod.number(),
    discountCode: zod.string().nullable(),
    discountId: zod.string(),
    discountName: zod.string().nullable(),
  } satisfies ColumnFields<typeof order>)
  .transform(({ currency, discountAmount, discountCode, discountId, discountName }) => ({
    amount: { amount: fromMinorUnits({ currency, minorUnits: discountAmount }), currency },
    code: discountCode,
    id: discountId,
    name: discountName,
  }))

const orderMetadata = zod.object({ [ORDER.CHECKOUT.METADATA.LOCALE]: fieldsZodSchemas.locale })

export const orderZodSchemas = {
  getCustomers,
  getOrders,
  mirroredDiscount,
  orderIdInput,
  orderMetadata,
  refundOrder,
  refundTerms,
}
