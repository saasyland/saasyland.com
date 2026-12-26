import type { JSX } from "react"

import type { QueryClient } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { loadContinueLearning } from "~/src/modules/course/course.continue-learning"
import { licenseSearchSchema } from "~/src/modules/license/license.zod"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { loadLicenseSummary } from "~/src/modules/license/use-cases/load-license-summary"
import { loadRecentOrders } from "~/src/modules/order/order.recent"

import { onlyDeclaredSearch } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/seo"

import { LicenseOverview } from "~/src/presentation/components/custom/app/license/license-overview"
import { AppOverviewPending } from "~/src/presentation/components/custom/app/overview/app-overview-pending"
import { LicenseSummary } from "~/src/presentation/components/custom/app/overview/license-summary"
import { QuickStart } from "~/src/presentation/components/custom/app/overview/quick-start"
import { SupportPerks } from "~/src/presentation/components/custom/app/overview/support-perks"
import { RecentOrders } from "~/src/presentation/components/custom/billing/recent-orders"
import { ContinueLearning } from "~/src/presentation/components/custom/courses/continue-learning"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ROUTES } from "~/src/routes"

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

const NAMESPACE = "pages.app"

interface StreamedSectionContext {
  readonly locale: SupportedLocale
  readonly queryClient: QueryClient
}

const STREAMED_SECTIONS: readonly ((context: StreamedSectionContext) => void)[] = [loadContinueLearning, loadRecentOrders]

export const Route = createFileRoute("/app/")({
  validateSearch: licenseSearchSchema,
  search: { middlewares: [onlyDeclaredSearch(licenseSearchSchema)] },
  component: OverviewPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    for (const load of STREAMED_SECTIONS) {
      load({ locale, queryClient: context.queryClient })
    }

    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      loadLicenseSummary({ queryClient: context.queryClient }),
      context.queryClient.query({ ...currentLicenseKeyQuery, staleTime: "static" }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.APP.INDEX),
  pendingComponent: AppOverviewPending,
  staticData: { namespaces: [NAMESPACE] },
})
