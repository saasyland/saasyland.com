import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import type { TimeSeries } from "~/src/modules/_core/types/time-series"
import { paidOrdersTrend } from "~/src/modules/order/order.utils"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"

import { StatFigures } from "~/src/presentation/components/custom/admin/dashboard/stat-figures"

export const PaidOrdersStat = ({ period }: { readonly period: TimeSeries["period"] }): JSX.Element => {
  const revenue = useSuspenseQuery(revenueQuery({ period })).data

  return <StatFigures period={period} {...paidOrdersTrend(revenue)} />
}
