import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { polar } from "~/src/integrations/polar/polar.config"
import { isPolarStatus } from "~/src/integrations/polar/polar.errors"

import { HTTP } from "~/src/modules/_core/constants/http"
import { ORDER } from "~/src/modules/order/order.constants"
import { ownedOrderInvoice } from "~/src/modules/order/order.server"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"

import { attemptExpected } from "~/src/lib/errors/result"

const generateInvoice = async (orderId: Order["select"]["id"]) => {
  const requested = await attemptExpected({
    expected: [
      { matches: (error) => isPolarStatus(error, HTTP.STATUS.UNPROCESSABLE_CONTENT), reason: ORDER.INVOICE.STATUS.MISSING_DETAILS },
    ],
    run: () => polar.orders.generateInvoice(orderId),
  })

  return { status: requested.ok ? ORDER.INVOICE.STATUS.GENERATING : requested.reason }
}

export const requestCurrentOrderInvoice = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([withRateLimit({ ...ORDER.INVOICE.RATE_LIMIT, mutationKey: ORDER.MUTATION_KEYS.REQUEST_INVOICE }), signedIn])
  .validator((input: Order["orderIdInput"]) => orderZodSchemas.orderIdInput.parse(input))
  .handler(async ({ context, data: { orderId } }) => {
    const invoice = await ownedOrderInvoice({ orderId, userId: context.auth.user.id })

    if (invoice.status === ORDER.INVOICE.STATUS.ISSUED) {
      return invoice
    }

    return generateInvoice(orderId)
  })

export const requestCurrentOrderInvoiceMutation = mutationOptions({
  mutationFn: (data: Order["orderIdInput"]) => requestCurrentOrderInvoice({ data }),
  mutationKey: ORDER.MUTATION_KEYS.REQUEST_INVOICE,
})
