import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi, linkOptions } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"

import { Tabs, TabsContent, TabsList } from "~/src/presentation/components/shadcn/tabs"

import { COUNTRY_GRID_ID, useCountryColumns } from "~/src/presentation/components/custom/admin/analytics/country-columns"
import { PAGE_GRID_ID, usePageColumns } from "~/src/presentation/components/custom/admin/analytics/page-columns"
import { SOURCE_GRID_ID, useSourceColumns } from "~/src/presentation/components/custom/admin/analytics/source-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"
import { TabsLink } from "~/src/presentation/components/custom/navigation/tabs-link"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.ANALYTICS)

export const TrafficBreakdown = (): JSX.Element | undefined => {
  const t = useTranslations("pages.admin.analytics")
  const { breakdown, range } = route.useSearch()
  const pageColumns = usePageColumns()
  const sourceColumns = useSourceColumns()
  const countryColumns = useCountryColumns()
  const traffic = useSuspenseQuery(trafficQuery({ range })).data

  if (traffic.outcome === READ_OUTCOME.READY) {
    return (
      <Tabs selectedKey={breakdown}>
        <TabsList aria-label={t("traffic.title")}>
          {ANALYTICS.TRAFFIC.BREAKDOWNS.map((option) => (
            <TabsLink
              className="px-2.5"
              href={linkOptions({ from: ROUTES.ADMIN.ANALYTICS, search: (previous) => ({ ...previous, breakdown: option }), to: "." })}
              id={option}
              key={option}
              routerOptions={{ replace: true, resetScroll: false }}
            >
              {t(`${option}.title`)}
            </TabsLink>
          ))}
        </TabsList>
        <TabsContent className="mt-2 flex flex-col gap-3" id={ANALYTICS.TRAFFIC.BREAKDOWN.PAGES}>
          <p className="text-body-sm text-muted-foreground">{t("pages.description")}</p>
          <DataGrid columns={pageColumns} data={traffic.pages} empty={t("pages.empty")} id={PAGE_GRID_ID} label={t("pages.title")} />
        </TabsContent>
        <TabsContent className="mt-2 flex flex-col gap-3" id={ANALYTICS.TRAFFIC.BREAKDOWN.SOURCES}>
          <p className="text-body-sm text-muted-foreground">{t("sources.description")}</p>
          <DataGrid
            columns={sourceColumns}
            data={traffic.sources}
            empty={t("sources.empty")}
            id={SOURCE_GRID_ID}
            label={t("sources.title")}
          />
        </TabsContent>
        <TabsContent className="mt-2 flex flex-col gap-3" id={ANALYTICS.TRAFFIC.BREAKDOWN.COUNTRIES}>
          <p className="text-body-sm text-muted-foreground">{t("countries.description")}</p>
          <DataGrid
            columns={countryColumns}
            data={traffic.countries}
            empty={t("countries.empty")}
            id={COUNTRY_GRID_ID}
            label={t("countries.title")}
          />
        </TabsContent>
      </Tabs>
    )
  }
}
