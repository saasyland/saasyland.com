import type { QueryClient } from "@tanstack/react-query"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { getCustomersPageQuery } from "~/src/modules/order/use-cases/get-customers"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { userOrdersQuery } from "~/src/modules/order/use-cases/get-user-orders"

import { adminUser } from "~/src/presentation/components/custom/admin/__test__/fixtures/auth"

export const seedPaymentsQueries = (queryClient: QueryClient): void => {
  queryClient.setQueryData(getCustomersPageQuery().queryKey, { rows: [], total: 0 })
  queryClient.setQueryData(userOrdersQuery({ userId: adminUser().id }).queryKey, { orders: [], revenue: [] })

  for (const period of TIME_SERIES.PERIODS) {
    queryClient.setQueryData(revenueQuery({ period }).queryKey, { bucket: TIME_SERIES.BUCKET.DAY, currencies: [] })
  }
}
