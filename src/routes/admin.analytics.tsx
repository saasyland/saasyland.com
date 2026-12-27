import { type JSX, Suspense } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { trafficQuery } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.traffic"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { buyerRetentionQuery } from "~/src/modules/order/use-cases/get-buyer-retention"
import { churnQuery } from "~/src/modules/order/use-cases/get-churn"
import { salesFunnelQuery } from "~/src/modules/order/use-cases/get-sales-funnel"

import { ANALYTICS_RANGES } from "~/src/data/admin-analytics"

import { attemptAsync } from "~/src/lib/errors/result"
import { searchChoice } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/seo"

import { AdminAnalyticsPending } from "~/src/presentation/components/custom/admin/analytics/admin-analytics-pending"
import { AnalyticsRangePicker } from "~/src/presentation/components/custom/admin/analytics/analytics-range-picker"
import { BuyerRetention } from "~/src/presentation/components/custom/admin/analytics/buyer-retention"
import { BuyerRetentionPending } from "~/src/presentation/components/custom/admin/analytics/buyer-retention-pending"
import { ChurnFigures } from "~/src/presentation/components/custom/admin/analytics/churn-figures"
import { ChurnFiguresPending } from "~/src/presentation/components/custom/admin/analytics/churn-figures-pending"
import { SalesFunnel } from "~/src/presentation/components/custom/admin/analytics/sales-funnel"
import { SalesFunnelPending } from "~/src/presentation/components/custom/admin/analytics/sales-funnel-pending"
import { TrafficBreakdown } from "~/src/presentation/components/custom/admin/analytics/traffic-breakdown"
import { TrafficBreakdownPending } from "~/src/presentation/components/custom/admin/analytics/traffic-breakdown-pending"
import { TrafficOverview } from "~/src/presentation/components/custom/admin/analytics/traffic-overview"
import { TrafficOverviewPending } from "~/src/presentation/components/custom/admin/analytics/traffic-overview-pending"
import { TimeSeriesBars } from "~/src/presentation/components/custom/admin/dashboard/time-series-chart"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ROUTES } from "~/src/routes"

const AnalyticsPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.analytics")

  return (
    <div className="flex w-full animate-in flex-col space-y-8 pb-8 duration-500 fade-in-50">
      <PageHeader description={t("description")} title={t("title")} />

      <AnalyticsRangePicker />

      <Suspense fallback={<TrafficOverviewPending />}>
        <TrafficOverview />
      </Suspense>

      <Suspense fallback={<TrafficBreakdownPending />}>
        <TrafficBreakdown />
      </Suspense>

      <Suspense fallback={<SalesFunnelPending />}>
        <SalesFunnel />
      </Suspense>

      <Suspense fallback={<BuyerRetentionPending />}>
        <BuyerRetention />
      </Suspense>

      <Suspense fallback={<ChurnFiguresPending />}>
        <ChurnFigures />
      </Suspense>
    </div>
  )
}

const NAMESPACE = "pages.admin.analytics"

const SEARCH_DEFAULTS = { range: TIME_RANGE.LAST_30_DAYS }

export const Route = createFileRoute("/admin/analytics")({
  validateSearch: zod.object({ range: searchChoice({ choices: ANALYTICS_RANGES, fallback: SEARCH_DEFAULTS.range }) }),
  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  loaderDeps: ({ search: { range } }) => ({ range }),
  beforeLoad: requirePermission({ analytics: ["read"], order: ["read"] }),
  component: AnalyticsPage,

  loader: async ({ context, deps: { range } }) => {
    const locale = getCurrentLocale()
    void attemptAsync(() => context.queryClient.query({ ...trafficQuery({ range }), staleTime: "static" }))
    void attemptAsync(() => context.queryClient.query({ ...salesFunnelQuery({ range }), staleTime: "static" }))
    void attemptAsync(() => context.queryClient.query({ ...buyerRetentionQuery, staleTime: "static" }))
    void attemptAsync(() => context.queryClient.query({ ...churnQuery({ range }), staleTime: "static" }))
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE, queryClient: context.queryClient }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      TimeSeriesBars.preload?.(),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.ANALYTICS),
  pendingComponent: AdminAnalyticsPending,
  staticData: { namespaces: [NAMESPACE] },
})
