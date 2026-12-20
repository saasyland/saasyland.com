import type { models } from "@polar-sh/sdk/2026-10"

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

export const polarOrderAmounts = ({
  net_amount: netAmount,
  refunded_tax_amount: refundedTaxAmount,
  subtotal_amount: subtotalAmount,
}: Pick<models.Order, "net_amount" | "refunded_tax_amount" | "subtotal_amount">) => ({ netAmount, refundedTaxAmount, subtotalAmount })
