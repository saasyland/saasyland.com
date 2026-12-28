import { eq, sql } from "drizzle-orm"
import { drizzle } from "drizzle-orm/d1"

import { HTTP } from "~/src/modules/_core/constants/http"
import { order } from "~/src/modules/order/order.schema"

import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"

export const BILLING_ORDERS_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/orders/drop-amounts",

    respond: async ({ env, url }) => {
      const copy = e2eZodSchemas.placedOrder.safeParse(Object.fromEntries(url.searchParams))
      if (copy.success) {
        const dropped = await drizzle(env.DB)
          .update(order)
          .set({ netAmount: sql`null`, refundedTaxAmount: sql`null`, subtotalAmount: sql`null` })
          .where(eq(order.id, copy.data.order))
          .returning({ id: order.id })

        return Response.json({ dropped: dropped.length })
      }

      return Response.json({ error: "An order ID is required" }, { status: HTTP.STATUS.BAD_REQUEST })
    },
  },
] as const satisfies readonly E2e["workerEntry"][]
