import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"

import { ORDER_QUERY_KEYS, POLAR_READ } from "~/src/modules/order/order.constants"
import { orderDisputes } from "~/src/modules/order/order.disputes"
import type { Order } from "~/src/modules/order/order.types"
import { billingCountryOf, moneyOf } from "~/src/modules/order/order.utils"
import { orderZodSchemas } from "~/src/modules/order/order.zod"

import { describeError, logError } from "~/src/lib/log"

const readPolarOrder = async (orderId: string) => {
  try {
    const live = await polar.orders.get(orderId)
    const [invoice] = live.is_invoice_generated ? [await polar.orders.invoice(orderId)] : []
    const money = (minorUnits: number) => moneyOf(minorUnits, live.currency)

    return {
      amounts: {
        discount: money(live.discount_amount),
        net: money(live.net_amount),
        refunded: money(live.refunded_amount),
        refundedTax: money(live.refunded_tax_amount),
        subtotal: money(live.subtotal_amount),
        tax: money(live.tax_amount),
        total: money(live.total_amount),
      },
      billingCountry: billingCountryOf(live.billing_address?.country),
      billingName: live.billing_name,
      customerEmail: live.customer.email,
      customerName: live.customer.name,
      discountCode: live.discount?.code,
      discountName: live.discount?.name,
      invoiceUrl: invoice?.url,
      orderStatus: live.status,
      read: POLAR_READ.AVAILABLE,
      refundable: money(live.refundable_amount),
    }
  } catch (error) {
    logError({ error: describeError(error), message: "the Polar order could not be read", orderId })

    return { read: POLAR_READ.UNAVAILABLE }
  }
}

const readDisputes = async (orderId: string) => {
  try {
    const disputes = await orderDisputes(orderId)

    return {
      disputes: disputes.map((dispute) => ({
        amount: moneyOf(dispute.amount + dispute.tax_amount, dispute.currency),
        evidenceDueBy: dispute.evidence_due_by,
        id: dispute.id,
        openedAt: new Date(dispute.created_at),
        reason: dispute.reason,
        status: dispute.status,
      })),
      read: POLAR_READ.AVAILABLE,
    }
  } catch (error) {
    logError({ error: describeError(error), message: "the Polar disputes of an order could not be read", orderId })

    return { read: POLAR_READ.UNAVAILABLE }
  }
}

export const getOrderPolar = createServerFn({ method: "GET" })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["getOrderPolar"]) => orderZodSchemas.getOrderPolar.parse(input))
  .handler(async ({ data: { orderId } }) => {
    const [live, disputes] = await Promise.all([readPolarOrder(orderId), readDisputes(orderId)])

    return { disputes, polar: live }
  })

export const orderPolarQuery = (input: Order["getOrderPolar"]) =>
  queryOptions({
    queryFn: () => getOrderPolar({ data: input }),
    queryKey: [...ORDER_QUERY_KEYS.POLAR_DETAIL, input],
  })
