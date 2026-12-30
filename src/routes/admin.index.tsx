import type { JSX } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"

import { useDashboardPeriod } from "~/src/hooks/admin/use-dashboard-period"

import { attemptAsync } from "~/src/lib/errors/result"
import { pageHead } from "~/src/lib/seo/page-head"

import { DashboardActions } from "~/src/presentation/components/custom/admin/dashboard/actions"
import { AdminDashboardPending } from "~/src/presentation/components/custom/admin/dashboard/admin-dashboard-pending"
import { DashboardCharts } from "~/src/presentation/components/custom/admin/dashboard/charts"
import { DASHBOARD_CHARTS } from "~/src/presentation/components/custom/admin/dashboard/charts-pending"
import { DASHBOARD_STATS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-stats"
import { DashboardPanels } from "~/src/presentation/components/custom/admin/dashboard/panels"
import { DASHBOARD_PANELS } from "~/src/presentation/components/custom/admin/dashboard/panels-pending"
import { DashboardStats } from "~/src/presentation/components/custom/admin/dashboard/stats"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"
import { RangePicker } from "~/src/presentation/components/custom/admin/range-picker"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

const DashboardPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard")
  const navigate = Route.useNavigate()

  const { period } = Route.useSearch()
  const shown = useDashboardPeriod()

  return (
    <div className="flex w-full animate-in flex-col gap-8 pb-8 duration-500 fade-in-50">
      <PageHeader
        actions={
          <>
            <RangePicker
              onChange={(option) => {
                void navigate({ replace: true, resetScroll: false, search: { period: option } })
              }}
              range={period}
              ranges={TIME_SERIES.PERIODS}
            />
            <DashboardActions />
          </>
        }
        description={t("metadata.description")}
        title={t("metadata.title")}
      />

      <div aria-busy={shown !== period} className={cn("flex flex-col gap-6", { grayscale: shown !== period })}>
        <DashboardStats />
        <DashboardCharts />
      </div>

      <DashboardPanels />
    </div>
  )
}

const SEARCH_DEFAULTS = { period: TIME_SERIES.DEFAULT_PERIOD }

export const Route = createFileRoute("/admin/")({
  validateSearch: zod.object({ period: searchParamsZodSchemas.choice({ choices: TIME_SERIES.PERIODS, fallback: SEARCH_DEFAULTS.period }) }),
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  loaderDeps: ({ search: { period } }) => ({ period }),
  component: DashboardPage,

  loader: async ({ context, deps: { period } }) => {
    const sections = [...DASHBOARD_STATS, ...DASHBOARD_CHARTS, ...DASHBOARD_PANELS]
    const { role } = context.session.user
    for (const { prefetch } of sections.filter(({ permission }) => hasPermission({ permission, role }))) {
      void attemptAsync(() => prefetch({ period, queryClient: context.queryClient }))
    }

    await TimeSeriesBars.preload?.()
  },

  head: pageHead,
  pendingComponent: AdminDashboardPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.DASHBOARD },
})
