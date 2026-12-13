import type * as zod from "zod"

import type { order } from "~/src/modules/order/order.schema"
import type { Money } from "~/src/modules/order/order.utils"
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
import type { getUserOrders } from "~/src/modules/order/use-cases/get-user-orders"

type OrderDetail = Awaited<ReturnType<typeof getOrder>>

type OrderPolarDetail = Awaited<ReturnType<typeof getOrderPolar>>

export interface Order {
  select: typeof order.$inferSelect
  insert: typeof order.$inferInsert
  money: Money
  revenue: Awaited<ReturnType<typeof getRevenue>>
  currencyRevenue: Awaited<ReturnType<typeof getRevenue>>["currencies"][number]
  listRow: Awaited<ReturnType<typeof getOrders>>["rows"][number]
  customerRow: Awaited<ReturnType<typeof getCustomers>>["rows"][number]
  productSales: Awaited<ReturnType<typeof getProductSales>>["products"][number]
  detail: OrderDetail
  filterOptions: Awaited<ReturnType<typeof getOrderFilters>>
  polarDetail: OrderPolarDetail
  polarOrder: Extract<OrderPolarDetail["polar"], { amounts: unknown }>
  dispute: Extract<OrderPolarDetail["disputes"], { disputes: unknown }>["disputes"][number]
  userOrders: Awaited<ReturnType<typeof getUserOrders>>
  currentOrders: Awaited<ReturnType<typeof getCurrentOrders>>
  currentOrder: Awaited<ReturnType<typeof getCurrentOrders>>["orders"][number]
  salesFunnel: Awaited<ReturnType<typeof getSalesFunnel>>
  retentionRow: Awaited<ReturnType<typeof getBuyerRetention>>["rows"][number]
  churn: Awaited<ReturnType<typeof getChurn>>
  orderFilters: zod.output<typeof orderZodSchemas.getOrders>["filters"]
  customerFilters: zod.output<typeof orderZodSchemas.getCustomers>["filters"]
  getChurn: zod.input<typeof orderZodSchemas.getChurn>
  getCurrentOrderInvoice: zod.input<typeof orderZodSchemas.getCurrentOrderInvoice>
  getCustomers: zod.input<typeof orderZodSchemas.getCustomers>
  getOrder: zod.input<typeof orderZodSchemas.getOrder>
  getOrderPolar: zod.input<typeof orderZodSchemas.getOrderPolar>
  getOrders: zod.input<typeof orderZodSchemas.getOrders>
  getRevenue: zod.input<typeof orderZodSchemas.getRevenue>
  getSalesFunnel: zod.input<typeof orderZodSchemas.getSalesFunnel>
  getUserOrders: zod.input<typeof orderZodSchemas.getUserOrders>
  refundOrder: zod.input<typeof orderZodSchemas.refundOrder>
  requestCurrentOrderInvoice: zod.input<typeof orderZodSchemas.requestCurrentOrderInvoice>
  searchOrders: zod.input<typeof orderZodSchemas.searchOrders>
}
