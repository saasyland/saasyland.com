import { PolarClientError } from "@polar-sh/sdk"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { INVOICE_RATE_LIMIT, INVOICE_RATE_LIMIT_KIND, ORDER_INVOICE_STATUS, ORDER_MUTATION_KEYS } from "~/src/modules/order/order.constants"
import { ownedOrderInvoice } from "~/src/modules/order/order.invoice"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"

const lacksBillingDetails = (error: unknown): boolean =>
  error instanceof PolarClientError && error.statusCode === HTTP_STATUS.UNPROCESSABLE_CONTENT

const generateInvoice = async (orderId: string) => {
  try {
    await polar.orders.generateInvoice(orderId)
  } catch (error) {
    if (lacksBillingDetails(error)) {
      return { status: ORDER_INVOICE_STATUS.MISSING_DETAILS } as const
    }
    throw error
  }

  return { status: ORDER_INVOICE_STATUS.GENERATING } as const
}

export const requestCurrentOrderInvoice = createServerFn({ method: "POST" })
  .middleware([withRateLimit(INVOICE_RATE_LIMIT_KIND, INVOICE_RATE_LIMIT), authorized()])
  .validator((input: Order["requestCurrentOrderInvoice"]) => orderZodSchemas.requestCurrentOrderInvoice.parse(input))
  .handler(async ({ context, data: { orderId } }) => {
    const invoice = await ownedOrderInvoice({ orderId, userId: context.auth.user.id })

    if (invoice.status === ORDER_INVOICE_STATUS.ISSUED) {
      return invoice
    }

    return generateInvoice(orderId)
  })

export const requestCurrentOrderInvoiceMutation = mutationOptions({
  mutationFn: (data: Order["requestCurrentOrderInvoice"]) => requestCurrentOrderInvoice({ data }),
  mutationKey: ORDER_MUTATION_KEYS.REQUEST_INVOICE,
})
