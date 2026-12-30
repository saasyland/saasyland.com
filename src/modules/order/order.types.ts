import type { models } from "@polar-sh/sdk/2026-10"
import type * as zod from "zod"

import type { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { searchZodSchemas } from "~/src/modules/_core/zod/search"
import type { timeSeriesZodSchemas } from "~/src/modules/_core/zod/time-series"
import type { createCheckout } from "~/src/modules/order/order.checkout"
import type { order } from "~/src/modules/order/order.schema"
import type { moneyOf, revenueRows } from "~/src/modules/order/order.server"
import type { orderZodSchemas } from "~/src/modules/order/order.zod"
import type { getBuyerRetention } from "~/src/modules/order/use-cases/get-buyer-retention"
import type { getChurn } from "~/src/modules/order/use-cases/get-churn"
import type { getCurrentOrders } from "~/src/modules/order/use-cases/get-current-orders"
import type { getCustomers } from "~/src/modules/order/use-cases/get-customers"
import type { getOrder } from "~/src/modules/order/use-cases/get-order"
import type { getOrderFilters } from "~/src/modules/order/use-cases/get-order-filters"
import type { getOrderPolar } from "~/src/modules/order/use-cases/get-order-polar"
import type { getOrders } from "~/src/modules/order/use-cases/get-orders"
import type { getProductSales } from "~/src/modules/order/use-cases/get-product-sales"
import type { getRevenue } from "~/src/modules/order/use-cases/get-revenue"
import type { getSalesFunnel } from "~/src/modules/order/use-cases/get-sales-funnel"

export interface Order {
  select: typeof order.$inferSelect
  insert: typeof order.$inferInsert
  money: ReturnType<typeof moneyOf>
  checkoutTerms: Required<Pick<models.CheckoutCreate, "allow_discount_codes" | "metadata">> & Pick<models.CheckoutCreate, "prices">
  startedCheckout: Awaited<ReturnType<typeof createCheckout>>
  refundForm: { amount: string; comment: string; reason: Order["refundOrder"]["reason"] }
  revenue: Awaited<ReturnType<typeof getRevenue>>
  revenueRow: Awaited<ReturnType<typeof revenueRows>>[number]
  currencyRevenue: Order["revenue"]["currencies"][number]
  listRow: Awaited<ReturnType<typeof getOrders>>["rows"][number]
  customerRow: Awaited<ReturnType<typeof getCustomers>>["rows"][number]
  productSales: Awaited<ReturnType<typeof getProductSales>>["products"][number]
  detail: Awaited<ReturnType<typeof getOrder>>
  filterOptions: Awaited<ReturnType<typeof getOrderFilters>>
  polarDetail: Awaited<ReturnType<typeof getOrderPolar>>
  polarOrder: Extract<Order["polarDetail"]["polar"], { outcome: typeof READ_OUTCOME.READY }>
  dispute: Extract<Order["polarDetail"]["disputes"], { outcome: typeof READ_OUTCOME.READY }>["disputes"][number]
  currentOrders: Awaited<ReturnType<typeof getCurrentOrders>>
  currentOrder: Order["currentOrders"]["orders"][number]
  salesFunnel: Awaited<ReturnType<typeof getSalesFunnel>>
  retentionRow: Awaited<ReturnType<typeof getBuyerRetention>>["rows"][number]
  churn: Awaited<ReturnType<typeof getChurn>>
  orderFilters: zod.output<typeof orderZodSchemas.getOrders>["filters"]
  customerFilters: zod.output<typeof orderZodSchemas.getCustomers>["filters"]
  getChurn: zod.input<typeof timeSeriesZodSchemas.timeRange>
  getCustomers: zod.input<typeof orderZodSchemas.getCustomers>
  getOrders: zod.input<typeof orderZodSchemas.getOrders>
  getRevenue: zod.input<typeof timeSeriesZodSchemas.period>
  getSalesFunnel: zod.input<typeof timeSeriesZodSchemas.timeRange>
  mirroredDiscount: zod.output<typeof orderZodSchemas.mirroredDiscount>
  orderIdInput: zod.input<typeof orderZodSchemas.orderIdInput>
  orderMetadata: zod.output<typeof orderZodSchemas.orderMetadata>
  refundOrder: zod.input<typeof orderZodSchemas.refundOrder>
  refundTerms: zod.output<ReturnType<typeof orderZodSchemas.refundTerms>>
  searchOrders: zod.input<typeof searchZodSchemas.search>
}
