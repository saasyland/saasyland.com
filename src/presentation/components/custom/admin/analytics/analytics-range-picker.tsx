import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"

import { RangePicker } from "~/src/presentation/components/custom/admin/range-picker"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.ANALYTICS)

export const AnalyticsRangePicker = (): JSX.Element => {
  const navigate = route.useNavigate()
  const range = route.useSearch({ select: (search) => search.range })

  return (
    <RangePicker
      onChange={(option) => {
        void navigate({ replace: true, resetScroll: false, search: (previous) => ({ ...previous, range: option }) })
      }}
      range={range}
      ranges={ANALYTICS.RANGES}
    />
  )
}
