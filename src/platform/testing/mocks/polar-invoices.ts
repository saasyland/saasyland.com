import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { type Endpoint, type EndpointCall, notFound, resourceId, respond } from "~/src/platform/testing/mocks/polar-http"
import { refuse } from "~/src/platform/testing/mocks/provider-response"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { POLAR_ORDER_STATUS, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"

export const POLAR_INVOICES_API = {
  ORDER_INVOICE: "/v1/orders/:id/invoice",
} as const

export const polarInvoiceUrl = (orderId: string): string => `${polarCheckoutOrigin(env.POLAR_SERVER)}/invoices/${orderId}.pdf`

export const polarInvoiceEndpoints = (orders: Map<string, models.Order>): readonly Endpoint[] => {
  const readInvoice = ({ match }: EndpointCall): Promise<Response> => {
    const orderId = resourceId(match)

    const order = orders.get(orderId)
    if (order?.is_invoice_generated === true) {
      return Promise.resolve(respond({ body: { url: polarInvoiceUrl(orderId) } satisfies models.OrderInvoice, status: HTTP_STATUS.OK }))
    }

    return Promise.resolve(notFound())
  }

  const INVOICE_STATUSES: ReadonlySet<models.OrderStatus> = new Set([
    POLAR_ORDER_STATUS.PAID,
    POLAR_ORDER_STATUS.PARTIALLY_REFUNDED,
    POLAR_ORDER_STATUS.REFUNDED,
  ])

  const generateInvoice = ({ match }: EndpointCall) => {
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
          status: HTTP_STATUS.CONFLICT,
        }),
      )
    }

    if (order.billing_name === null || order.billing_address === null) {
      return Promise.resolve(
        refuse({
          body: {
            detail: "Order is missing billing name or address.",
            error: "MissingInvoiceBillingDetails",
          } satisfies models.MissingInvoiceBillingDetails,
          reason: `order ${orderId} has no billing name or address`,
          status: HTTP_STATUS.UNPROCESSABLE_CONTENT,
        }),
      )
    }

    orders.set(orderId, { ...order, is_invoice_generated: true })

    return Promise.resolve(respond({ body: {}, status: HTTP_STATUS.ACCEPTED }))
  }

  return [
    {
      method: HTTP_METHOD.GET,
      pattern: new URLPattern({ pathname: POLAR_INVOICES_API.ORDER_INVOICE }),
      respond: readInvoice,
      scope: POLAR_SCOPE.ORDERS,
    },
    {
      method: HTTP_METHOD.POST,
      pattern: new URLPattern({ pathname: POLAR_INVOICES_API.ORDER_INVOICE }),
      respond: generateInvoice,
      scope: POLAR_SCOPE.ORDERS,
    },
  ]
}
