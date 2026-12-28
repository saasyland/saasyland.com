import { TIME } from "~/src/modules/_core/constants/time"
import type { Order } from "~/src/modules/order/order.types"

import { userStatement } from "~/e2e/data/auth.seed"
import {
  TEST_BUYER_ORDERS,
  TEST_ORDER_BUYER,
  TEST_ORDER_BUYER_CUSTOMER_ID,
  TEST_ORDER_DISCOUNT,
  TEST_REVENUE_CUSTOMER_ID,
  TEST_REVENUE_ORDERS,
  TEST_REVENUE_PRODUCT_ID,
  TEST_REVENUE_PRODUCT_NAME,
} from "~/e2e/data/payments"
import { SQL_NULL, literal } from "~/e2e/data/seed"
import type { E2e } from "~/e2e/e2e.types"

interface SeededTerms {
  readonly country: string
  readonly discountAmount: number
  readonly discounted: boolean
}

const termsColumns = ({ country, discountAmount, discounted = false }: Partial<SeededTerms> = {}): string => {
  const { code, id, name }: Partial<typeof TEST_ORDER_DISCOUNT> = discounted ? TEST_ORDER_DISCOUNT : {}

  return [literal(country), discountAmount ?? SQL_NULL, literal(id), literal(code), literal(name)].join(", ")
}

const orderStatement = ({
  now,
  order,
}: {
  readonly now: number
  readonly order: Pick<
    Order["select"],
    "currency" | "customerId" | "description" | "id" | "productId" | "refundedAmount" | "status" | "totalAmount"
  > &
    Partial<Pick<Order["select"], "userId">> & { readonly daysAgo: number; readonly terms?: SeededTerms }
}): string => {
  const placed = String(now - order.daysAgo * TIME.MILLISECONDS_PER_DAY)

  return `INSERT INTO "order" (id, customer_id, product_id, status, currency, total_amount, refunded_amount, description, placed_at, changed_at, user_id, billing_country, discount_amount, discount_id, discount_code, discount_name) VALUES (${literal(order.id)}, ${literal(order.customerId)}, ${literal(order.productId)}, ${literal(order.status)}, ${literal(order.currency)}, ${order.totalAmount}, ${order.refundedAmount}, ${literal(order.description)}, ${placed}, ${placed}, ${literal(order.userId)}, ${termsColumns(order.terms)}) ON CONFLICT(id) DO UPDATE SET placed_at = excluded.placed_at, changed_at = excluded.changed_at, description = excluded.description, user_id = excluded.user_id, billing_country = excluded.billing_country, discount_amount = excluded.discount_amount, discount_id = excluded.discount_id, discount_code = excluded.discount_code, discount_name = excluded.discount_name;`
}

export const paymentsSeed = (): Promise<E2e["seed"]> => {
  const now = Date.now()

  return Promise.resolve({
    objects: [],
    statements: [
      userStatement(TEST_ORDER_BUYER),
      ...TEST_REVENUE_ORDERS.map((order) =>
        orderStatement({
          now,
          order: {
            ...order,
            customerId: TEST_REVENUE_CUSTOMER_ID,
            description: TEST_REVENUE_PRODUCT_NAME,
            productId: TEST_REVENUE_PRODUCT_ID,
          },
        }),
      ),
      ...TEST_BUYER_ORDERS.map(({ country, discountAmount, discounted, product, ...order }) =>
        orderStatement({
          now,
          order: {
            ...order,
            customerId: TEST_ORDER_BUYER_CUSTOMER_ID,
            description: product.name,
            productId: product.id,
            terms: { country, discountAmount, discounted },
            userId: TEST_ORDER_BUYER.id,
          },
        }),
      ),
    ],
  })
}
