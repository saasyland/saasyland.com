import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { type Endpoint, notFound, refuse, resourceId, respond } from "~/src/platform/testing/mocks/polar-http"

import { polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"
import { POLAR_ORDER_STATUS, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

export const POLAR_INVOICES_API = {
  ORDER_INVOICE: "/v1/orders/:id/invoice",
} as const

export const polarInvoiceUrl = (orderId: string): string => `${polarCheckoutOrigin(env.POLAR_SERVER)}/invoices/${orderId}.pdf`

export const polarInvoiceEndpoints = (orders: Map<string, models.Order>): readonly Endpoint[] => {
  const readInvoice = (_request: Request, match: URLPatternResult): Response => {
    const orderId = resourceId(match)

    const order = orders.get(orderId)
    if (order?.is_invoice_generated !== true) {
      return notFound()
    }

    return respond(HTTP_STATUS.OK, { url: polarInvoiceUrl(orderId) } satisfies models.OrderInvoice)
  }

  const INVOICE_STATUSES: ReadonlySet<models.OrderStatus> = new Set([
    POLAR_ORDER_STATUS.PAID,
    POLAR_ORDER_STATUS.PARTIALLY_REFUNDED,
    POLAR_ORDER_STATUS.REFUNDED,
  ])

  const generateInvoice = (_request: Request, match: URLPatternResult) => {
    const orderId = resourceId(match)

    const order = orders.get(orderId)
    if (order === undefined) {
      return notFound()
    }

    if (!INVOICE_STATUSES.has(order.status)) {
      return refuse(
        HTTP_STATUS.CONFLICT,
        {
          detail: "Order is not eligible for invoice generation.",
          error: "OrderNotEligibleForInvoice",
        } satisfies models.OrderNotEligibleForInvoice,
        `order ${orderId} is ${order.status}`,
      )
    }

    if (order.billing_name === null || order.billing_address === null) {
      return refuse(
        HTTP_STATUS.UNPROCESSABLE_CONTENT,
        {
          detail: "Order is missing billing name or address.",
          error: "MissingInvoiceBillingDetails",
        } satisfies models.MissingInvoiceBillingDetails,
        `order ${orderId} has no billing name or address`,
      )
    }

    orders.set(orderId, { ...order, is_invoice_generated: true })

    return respond(HTTP_STATUS.ACCEPTED, {})
  }

  return [
    {
      method: "GET",
      pattern: new URLPattern({ pathname: POLAR_INVOICES_API.ORDER_INVOICE }),
      respond: readInvoice,
      scope: POLAR_SCOPE.ORDERS,
    },
    {
      method: "POST",
      pattern: new URLPattern({ pathname: POLAR_INVOICES_API.ORDER_INVOICE }),
      respond: generateInvoice,
      scope: POLAR_SCOPE.ORDERS,
    },
  ]
}
