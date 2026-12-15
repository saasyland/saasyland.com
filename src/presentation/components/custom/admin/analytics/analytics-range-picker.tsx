import type { JSX } from "react"

import { useNavigate } from "@tanstack/react-router"

import { ANALYTICS_RANGES } from "~/src/data/admin-analytics"

import { RangePicker } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"

import { ROUTES } from "~/src/routes"

type AnalyticsRange = (typeof ANALYTICS_RANGES)[number]

export const AnalyticsRangePicker = ({ range }: { readonly range: AnalyticsRange }): JSX.Element => {
  const navigate = useNavigate()

  return (
    <RangePicker
      onChange={(option) => {
        void navigate({ replace: true, resetScroll: false, search: { range: option }, to: ROUTES.ADMIN.ANALYTICS })
      }}
      range={range}
      ranges={ANALYTICS_RANGES}
    />
  )
}
