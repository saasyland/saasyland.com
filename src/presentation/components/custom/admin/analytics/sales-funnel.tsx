import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { salesFunnelQuery } from "~/src/modules/order/use-cases/get-sales-funnel"

import { funnelRows } from "~/src/lib/admin/sales-funnel"

import { Card } from "~/src/presentation/components/shadcn/card"

import { SalesFunnelStep } from "~/src/presentation/components/custom/admin/analytics/sales-funnel-step"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.ANALYTICS)

export const SalesFunnel = (): JSX.Element => {
  const t = useTranslations("pages.admin.analytics.funnel")
  const range = route.useSearch({ select: (search) => search.range })
  const traffic = useSuspenseQuery(trafficQuery({ range })).data
  const sales = useSuspenseQuery(salesFunnelQuery({ range })).data
  const counted = traffic.outcome === READ_OUTCOME.READY ? traffic.totals : {}
  const rows = funnelRows({ ...counted, ...sales })
  const largest = Math.max(1, ...rows.map(({ count }) => count?.value ?? 0))

  return (
    <Card className="flex flex-col gap-5 p-5">
      <div className="max-w-2xl">
        <h2 className="text-title text-foreground">{t("title")}</h2>
        <p className="mt-1 text-body-sm text-muted-foreground">{t("description")}</p>
      </div>
      <ol className="flex flex-col gap-4">
        {rows.map((row) => (
          <SalesFunnelStep key={row.step} largest={largest} row={row} />
        ))}
      </ol>
    </Card>
  )
}
