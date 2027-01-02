import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { ORDER } from "~/src/modules/order/order.constants"
import { billingCountryOf, moneyOf, orderDisputes } from "~/src/modules/order/order.server"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

const orderWithInvoice = async (orderId: Order["select"]["id"]) => {
  const live = await polar.orders.get(orderId)
  const [invoice] = live.is_invoice_generated ? [await polar.orders.invoice(orderId)] : []

  return { invoice, live }
}

const readPolarOrder = async (orderId: Order["select"]["id"]) => {
  const order = await attemptAsync(() => orderWithInvoice(orderId))

  if (order.ok) {
    const { invoice, live } = order.value
    const money = (minorUnits: number) => moneyOf({ code: live.currency, minorUnits })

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
      outcome: READ_OUTCOME.READY,
      refundable: money(live.refundable_amount),
    }
  }

  logger.error({ details: { orderId }, error: order.error, event: LOG_EVENT.ORDER.POLAR })

  return { outcome: READ_OUTCOME.UNAVAILABLE }
}

const readDisputes = async (orderId: Order["select"]["id"]) => {
  const disputes = await attemptAsync(() => orderDisputes(orderId))

  if (disputes.ok) {
    return {
      disputes: disputes.value.map((dispute) => ({
        amount: moneyOf({ code: dispute.currency, minorUnits: dispute.amount + dispute.tax_amount }),
        evidenceDueBy: dispute.evidence_due_by,
        id: dispute.id,
        openedAt: new Date(dispute.created_at),
        reason: dispute.reason,
        status: dispute.status,
      })),
      outcome: READ_OUTCOME.READY,
    }
  }

  logger.error({ details: { orderId }, error: disputes.error, event: LOG_EVENT.ORDER.DISPUTES })

  return { outcome: READ_OUTCOME.UNAVAILABLE }
}

export const getOrderPolar = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ order: ["read"] })])
  .validator((input: Order["orderIdInput"]) => orderZodSchemas.orderIdInput.parse(input))
  .handler(async ({ data: { orderId } }) => {
    const [live, disputes] = await Promise.all([readPolarOrder(orderId), readDisputes(orderId)])

    return { disputes, polar: live }
  })

export const orderPolarQuery = (input: Order["orderIdInput"]) =>
  queryOptions({
    queryFn: () => getOrderPolar({ data: input }),
    queryKey: [...ORDER.QUERY_KEYS.POLAR_DETAIL, input],
  })
