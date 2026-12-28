import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { currentCoursesQuery } from "~/src/modules/course/use-cases/get-current-courses"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { loadLicenseSummary } from "~/src/modules/license/use-cases/load-license-summary"
import { recentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"

import { attemptAsync } from "~/src/lib/errors/result"
import { onlyDeclaredSearch } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/page-head"

import { LicenseOverview } from "~/src/presentation/components/custom/app/license/license-overview"
import { AppOverviewPending } from "~/src/presentation/components/custom/app/overview/app-overview-pending"
import { LicenseSummary } from "~/src/presentation/components/custom/app/overview/license-summary"
import { QuickStart } from "~/src/presentation/components/custom/app/overview/quick-start"
import { SupportPerks } from "~/src/presentation/components/custom/app/overview/support-perks"
import { RecentOrders } from "~/src/presentation/components/custom/billing/recent-orders"
import { ContinueLearning } from "~/src/presentation/components/custom/courses/continue-learning"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

const OverviewPage = (): JSX.Element => {
  const t = useTranslations("pages.app")

  return (
    <div className="flex w-full flex-col gap-8">
      <PageHeader description={t("metadata.description")} title={t("metadata.title")} />
      <LicenseOverview />
      <div className="grid gap-6 lg:grid-cols-3">
        <LicenseSummary />
        <ContinueLearning />
        <QuickStart />
        <RecentOrders />
        <SupportPerks />
      </div>
    </div>
  )
}

export const Route = createFileRoute("/app/")({
  validateSearch: licenseZodSchemas.licenseSearch,
  search: { middlewares: [onlyDeclaredSearch(licenseZodSchemas.licenseSearch)] },
  component: OverviewPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    void attemptAsync(() =>
      Promise.all([
        context.queryClient.query({ ...currentCoursesQuery({ locale }), staleTime: "static" }),
        context.queryClient.query({ ...recentOrdersQuery, staleTime: "static" }),
      ]),
    )

    await Promise.all([
      loadLicenseSummary({ queryClient: context.queryClient }),
      context.queryClient.query({ ...currentLicenseKeyQuery, staleTime: "static" }),
    ])
  },

  head: pageHead,
  pendingComponent: AppOverviewPending,
  staticData: { namespace: NAMESPACES.PAGES.APP.INDEX },
})
