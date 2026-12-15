import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"

import { ORDER_QUERY_KEYS } from "~/src/modules/order/order.constants"
import { ownedOrderInvoice } from "~/src/modules/order/order.invoice"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"

export const getCurrentOrderInvoice = createServerFn({ method: "GET" })
  .middleware([authorized()])
  .validator((input: Order["getCurrentOrderInvoice"]) => orderZodSchemas.getCurrentOrderInvoice.parse(input))
  .handler(({ context, data: { orderId } }) => ownedOrderInvoice({ orderId, userId: context.auth.user.id }))

export const currentOrderInvoiceQuery = (input: Order["getCurrentOrderInvoice"]) =>
  queryOptions({
    gcTime: 0,
    queryFn: ({ signal }) => getCurrentOrderInvoice({ data: input, signal }),
    queryKey: [...ORDER_QUERY_KEYS.CURRENT_INVOICE, input],
  })
