import type { JSX } from "react"

import { getRouteApi, useNavigate } from "@tanstack/react-router"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"

import { RangePicker } from "~/src/presentation/components/custom/admin/range-picker"

import { ROUTES } from "~/src/routes"

const route = getRouteApi("/admin/analytics")

export const AnalyticsRangePicker = (): JSX.Element => {
  const navigate = useNavigate()
  const range = route.useSearch({ select: (search) => search.range })

  return (
    <RangePicker
      onChange={(option) => {
        void navigate({ replace: true, resetScroll: false, search: { range: option }, to: ROUTES.ADMIN.ANALYTICS })
      }}
      range={range}
      ranges={ANALYTICS.RANGES}
    />
  )
}
