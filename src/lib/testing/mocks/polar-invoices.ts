import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Testing } from "~/src/modules/_core/types/testing"

import { notFound, resourceId, respond } from "~/src/lib/testing/mocks/polar-http"
import { refuse } from "~/src/lib/testing/mocks/provider-response"

export const POLAR_INVOICES_API = {
  ORDER_INVOICE: "/v1/orders/:id/invoice",
} as const

export const polarInvoiceUrl = (orderId: string): string => `${polarCheckoutOrigin(env.POLAR_SERVER)}/invoices/${orderId}.pdf`

export const polarInvoiceEndpoints = (orders: Map<string, models.Order>): readonly Testing["endpoint"][] => {
  const readInvoice = ({ match }: Testing["endpointCall"]): Promise<Response> => {
    const orderId = resourceId(match)

    const order = orders.get(orderId)
    if (order?.is_invoice_generated === true) {
      return Promise.resolve(respond({ body: { url: polarInvoiceUrl(orderId) } satisfies models.OrderInvoice, status: HTTP.STATUS.OK }))
    }

    return Promise.resolve(notFound())
  }

  const INVOICE_STATUSES: ReadonlySet<models.OrderStatus> = new Set([
    POLAR.ORDER_STATUS.PAID,
    POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
    POLAR.ORDER_STATUS.REFUNDED,
  ])

  const generateInvoice = ({ match }: Testing["endpointCall"]) => {
    const orderId = resourceId(match)

    const order = orders.get(orderId)
    if (!order) {
      return Promise.resolve(notFound())
    }

    if (!INVOICE_STATUSES.has(order.status)) {
      return Promise.resolve(
        refuse({
          body: {
            detail: "Order is not eligible for invoice generation.",
            error: "OrderNotEligibleForInvoice",
          } satisfies models.OrderNotEligibleForInvoice,
          reason: `order ${orderId} is ${order.status}`,
          status: HTTP.STATUS.CONFLICT,
        }),
      )
    }

    if (order.billing_name && order.billing_address) {
      orders.set(orderId, { ...order, is_invoice_generated: true })

      return Promise.resolve(respond({ body: {}, status: HTTP.STATUS.ACCEPTED }))
    }

    return Promise.resolve(
      refuse({
        body: {
          detail: "Order is missing billing name or address.",
          error: "MissingInvoiceBillingDetails",
        } satisfies models.MissingInvoiceBillingDetails,
        reason: `order ${orderId} has no billing name or address`,
        status: HTTP.STATUS.UNPROCESSABLE_CONTENT,
      }),
    )
  }

  return [
    {
      method: HTTP.METHOD.GET,
      pattern: new URLPattern({ pathname: POLAR_INVOICES_API.ORDER_INVOICE }),
      respond: readInvoice,
      scope: POLAR.SCOPE.ORDERS,
    },
    {
      method: HTTP.METHOD.POST,
      pattern: new URLPattern({ pathname: POLAR_INVOICES_API.ORDER_INVOICE }),
      respond: generateInvoice,
      scope: POLAR.SCOPE.ORDERS,
    },
  ]
}
