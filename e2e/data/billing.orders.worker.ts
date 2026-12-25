import { eq, sql } from "drizzle-orm"
import { drizzle } from "drizzle-orm/d1"
import * as zod from "zod"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { order } from "~/src/modules/order/order.schema"

import { TEST_WORKER_KIND, type TestWorkerEntry } from "~/e2e/data/worker"

const copySchema = zod.object({ order: zod.string().min(1) })

export const BILLING_ORDERS_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/orders/drop-amounts",

    respond: async ({ env, url }) => {
      const copy = copySchema.safeParse(Object.fromEntries(url.searchParams))
      if (copy.success) {
        const dropped = await drizzle(env.DB)
          .update(order)
          .set({ netAmount: sql`null`, refundedTaxAmount: sql`null`, subtotalAmount: sql`null` })
          .where(eq(order.id, copy.data.order))
          .returning({ id: order.id })

        return Response.json({ dropped: dropped.length })
      }

      return Response.json({ error: "An order ID is required" }, { status: HTTP_STATUS.BAD_REQUEST })
    },
  },
] as const satisfies readonly TestWorkerEntry[]
