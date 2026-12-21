import { eq } from "drizzle-orm"
import { drizzle } from "drizzle-orm/d1"

import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"
import { order } from "~/src/modules/order/order.schema"

import {
  TEST_BUYER_ORDERS,
  TEST_ORDER_BILLING,
  TEST_ORDER_BUYER,
  TEST_ORDER_DISCOUNT,
  TEST_ORDER_DISPUTE,
  TEST_ORDER_PRODUCTS,
  TEST_REVENUE_ORDERS,
} from "~/e2e/data/payments"
import { TEST_WORKER_KIND, type TestWorkerEntry } from "~/e2e/data/worker"

export const PAYMENTS_TEST_WORKER = [
  {
    kind: TEST_WORKER_KIND.SETUP,

    setup: async () => {
      const { env } = await import("cloudflare:workers")
      const polar = await import("~/src/platform/testing/mocks/polar")
      const { polarOrderDiscount } = await import("~/src/platform/testing/lib/polar")
      polar.seedPolarCatalogue({ licenseKeyBenefits: [], products: Object.values(TEST_ORDER_PRODUCTS) })
      const now = Date.now()
      const discount = polarOrderDiscount({ ...TEST_ORDER_DISCOUNT, organizationId: env.POLAR_ORGANIZATION_ID })
      for (const {
        country,
        currency,
        daysAgo,
        discountAmount,
        discounted,
        id,
        product,
        refundedAmount,
        status,
        totalAmount,
      } of TEST_BUYER_ORDERS) {
        polar.createPolarOrder({
          externalCustomerId: TEST_ORDER_BUYER.id,
          overrides: {
            billing_address: { country },
            billing_name: TEST_ORDER_BILLING.name,
            created_at: new Date(now - daysAgo * MILLISECONDS_PER_DAY).toISOString(),
            currency,
            ...(discounted ? { discount, discount_id: discount.id } : {}),
            discount_amount: discountAmount,
            id,
            is_invoice_generated: discounted,
            net_amount: totalAmount,
            refunded_amount: refundedAmount,
            status,
            subtotal_amount: totalAmount + discountAmount,
            total_amount: totalAmount,
          },
          productId: product.id,
        })
      }

      const { daysAgo, orderId, reason, status } = TEST_ORDER_DISPUTE
      polar.createPolarDispute({
        fields: { created_at: new Date(now - daysAgo * MILLISECONDS_PER_DAY).toISOString(), reason },
        orderId,
        status,
      })
    },
  },
  {
    kind: TEST_WORKER_KIND.ENDPOINT,
    path: "/__test/orders/date-from-now",

    respond: async ({ env }) => {
      const now = Date.now()
      const database = drizzle(env.DB)
      const dated = await Promise.all(
        [...TEST_REVENUE_ORDERS, ...TEST_BUYER_ORDERS].map(({ daysAgo, id }) => {
          const placedAt = new Date(now - daysAgo * MILLISECONDS_PER_DAY)

          return database.update(order).set({ changedAt: placedAt, placedAt }).where(eq(order.id, id)).returning({ id: order.id })
        }),
      )

      return Response.json({ dated: dated.flat().length })
    },
  },
] as const satisfies readonly TestWorkerEntry[]
