import { type JSX, useDeferredValue } from "react"

import { createFileRoute, stripSearchParams, useNavigate } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { DEFAULT_PERIOD, PERIODS } from "~/src/modules/_core/constants/time-series"

import { attemptAsync } from "~/src/lib/errors/result"
import { searchChoice } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/seo"

import { DashboardActions } from "~/src/presentation/components/custom/admin/dashboard/actions"
import { AdminDashboardPending } from "~/src/presentation/components/custom/admin/dashboard/admin-dashboard-pending"
import { DashboardCharts } from "~/src/presentation/components/custom/admin/dashboard/charts"
import { DASHBOARD_CHARTS } from "~/src/presentation/components/custom/admin/dashboard/charts-pending"
import { DashboardPanels } from "~/src/presentation/components/custom/admin/dashboard/panels"
import { DASHBOARD_PANELS } from "~/src/presentation/components/custom/admin/dashboard/panels-pending"
import { DASHBOARD_STATS, DashboardStats } from "~/src/presentation/components/custom/admin/dashboard/stats"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"
import { RangePicker } from "~/src/presentation/components/custom/admin/range-picker"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ROUTES } from "~/src/routes"

const DashboardPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.dashboard")
  const navigate = useNavigate()

  const { period } = Route.useSearch()
  const shown = useDeferredValue(period)

  return (
    <div className="flex w-full animate-in flex-col gap-8 pb-8 duration-500 fade-in-50">
      <PageHeader
        actions={
          <>
            <RangePicker
              onChange={(option) => {
                void navigate({ replace: true, resetScroll: false, search: { period: option }, to: ROUTES.ADMIN.INDEX })
              }}
              range={period}
              ranges={PERIODS}
            />
            <DashboardActions />
          </>
        }
        description={t("metadata.description")}
        title={t("metadata.title")}
      />

      <div aria-busy={shown !== period} className={cn("flex flex-col gap-6", { grayscale: shown !== period })}>
        <DashboardStats period={shown} />
        <DashboardCharts period={shown} />
      </div>

      <DashboardPanels />
    </div>
  )
}

const NAMESPACE = "pages.admin.dashboard"

const SEARCH_DEFAULTS = { period: DEFAULT_PERIOD }

export const Route = createFileRoute("/admin/")({
  validateSearch: zod.object({ period: searchChoice({ choices: PERIODS, fallback: SEARCH_DEFAULTS.period }) }),
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  loaderDeps: ({ search: { period } }) => ({ period }),
  component: DashboardPage,

  loader: async ({ context, deps: { period } }) => {
    const locale = getCurrentLocale()
    const sections = [...DASHBOARD_STATS, ...DASHBOARD_CHARTS, ...DASHBOARD_PANELS]
    const { role } = context.session.user
    for (const { prefetch } of sections.filter(({ permission }) => hasPermission({ permission, role }))) {
      void attemptAsync(() => prefetch({ period, queryClient: context.queryClient }))
    }

    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE, queryClient: context.queryClient }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      TimeSeriesBars.preload?.(),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.INDEX),
  pendingComponent: AdminDashboardPending,
  staticData: { namespaces: [NAMESPACE] },
})
