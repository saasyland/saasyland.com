import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { ANALYTICS_STATUS } from "~/src/integrations/cloudflare/analytics-engine.constants"

import { trafficQuery } from "~/src/lib/analytics"

import { Card } from "~/src/presentation/components/shadcn/card"

import { TrafficFigures } from "~/src/presentation/components/custom/admin/analytics/traffic-figures"
import { TrafficOverviewNotice } from "~/src/presentation/components/custom/admin/analytics/traffic-overview-notice"

const route = getRouteApi("/admin/analytics")

export const TrafficOverview = (): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.traffic")
  const range = route.useSearch({ select: (search) => search.range })
  const traffic = useSuspenseQuery(trafficQuery({ range })).data

  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="max-w-2xl">
        <h2 className="text-title text-foreground">{t("title")}</h2>
        <p className="mt-1 text-body-sm text-muted-foreground">{t("description")}</p>
      </div>

      {traffic.status === ANALYTICS_STATUS.READY ? <TrafficFigures traffic={traffic} /> : <TrafficOverviewNotice status={traffic.status} />}
    </Card>
  )
}
