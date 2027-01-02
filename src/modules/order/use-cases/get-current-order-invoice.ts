import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"

import { HTTP } from "~/src/modules/_core/constants/http"
import { ORDER } from "~/src/modules/order/order.constants"
import { ownedOrderInvoice } from "~/src/modules/order/order.server"
import type { Order } from "~/src/modules/order/order.types"
import { orderZodSchemas } from "~/src/modules/order/order.zod"

export const getCurrentOrderInvoice = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .validator((input: Order["orderIdInput"]) => orderZodSchemas.orderIdInput.parse(input))
  .handler(({ context, data: { orderId } }) => ownedOrderInvoice({ orderId, userId: context.auth.user.id }))

export const currentOrderInvoiceQuery = (input: Order["orderIdInput"]) =>
  queryOptions({
    gcTime: 0,
    queryFn: () => getCurrentOrderInvoice({ data: input }),
    queryKey: [...ORDER.QUERY_KEYS.CURRENT_INVOICE, input],
  })
