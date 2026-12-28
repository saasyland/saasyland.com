import type { models } from "@polar-sh/sdk/2026-10"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import type { Order } from "~/src/modules/order/order.types"

import { totalOf } from "~/src/lib/collections/total"

export const polarOrderTerms = ({
  billing_address: billingAddress,
  discount,
  discount_amount: discountAmount,
  discount_id: discountId,
}: Pick<models.Order, "billing_address" | "discount" | "discount_amount" | "discount_id">) => ({
  billingCountry: billingAddress?.country,
  discountAmount,
  discountCode: discount?.code,
  discountId,
  discountName: discount?.name,
})

export const polarOrderAmounts = (paid: Pick<models.Order, "net_amount" | "refunded_tax_amount" | "subtotal_amount">) => ({
  netAmount: paid.net_amount,
  refundedTaxAmount: paid.refunded_tax_amount,
  subtotalAmount: paid.subtotal_amount,
})

export const netRevenueTrend = ({ currencies: [leading] }: Order["revenue"]) => ({
  currency: leading?.currency ?? DEFAULT_CURRENCY.CODE,
  current: leading?.net ?? 0,
  previous: leading?.previous.net ?? 0,
})

export const paidOrdersTrend = ({ currencies }: Order["revenue"]) => ({
  current: totalOf({ rows: currencies, value: ({ orders }) => orders }),
  previous: totalOf({ rows: currencies, value: ({ previous }) => previous.orders }),
})
