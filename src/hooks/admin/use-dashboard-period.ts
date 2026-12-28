import { useDeferredValue } from "react"

import { getRouteApi } from "@tanstack/react-router"

import type { TimeSeries } from "~/src/modules/_core/types/time-series"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.ADMIN.INDEX)

export const useDashboardPeriod = (): TimeSeries["period"] => useDeferredValue(route.useSearch({ select: ({ period }) => period }))
