import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { paidOrdersTrend } from "~/src/modules/order/order.utils"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

import { useDashboardPeriod } from "~/src/hooks/admin/use-dashboard-period"

import { StatFigures } from "~/src/presentation/components/custom/admin/dashboard/stat-figures"

export const PaidOrdersStat = (): JSX.Element => {
  const period = useDashboardPeriod()
  const revenue = useSuspenseQuery(revenueQuery({ period })).data

  return <StatFigures {...paidOrdersTrend(revenue)} />
}
