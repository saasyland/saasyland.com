import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"
import { isPolarStatus } from "~/src/integrations/polar/polar.errors"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { INVOICE_RATE_LIMIT, INVOICE_RATE_LIMIT_KIND, ORDER_INVOICE_STATUS, ORDER_MUTATION_KEYS } from "~/src/modules/order/order.constants"
import { ownedOrderInvoice } from "~/src/modules/order/order.invoice"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"

import { attemptExpected } from "~/src/lib/errors/result"

const generateInvoice = async (orderId: Order["select"]["id"]) => {
  const requested = await attemptExpected({
    expected: [
      { matches: (error) => isPolarStatus(error, HTTP_STATUS.UNPROCESSABLE_CONTENT), reason: ORDER_INVOICE_STATUS.MISSING_DETAILS },
    ],

    run: () => polar.orders.generateInvoice(orderId),
  })

  return { status: requested.ok ? ORDER_INVOICE_STATUS.GENERATING : requested.reason }
}

export const requestCurrentOrderInvoice = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...INVOICE_RATE_LIMIT, kind: INVOICE_RATE_LIMIT_KIND }), authorized()])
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
