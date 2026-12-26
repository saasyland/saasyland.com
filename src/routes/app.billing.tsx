import { type JSX, Suspense } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { currentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"
import { currentSubscriptionsQuery } from "~/src/modules/subscription/use-cases/get-current-subscriptions"

import { attemptAsync } from "~/src/lib/errors/result"
import { pageHead } from "~/src/lib/seo/seo"

import { AppBillingPending } from "~/src/presentation/components/custom/billing/app-billing-pending"
import { BillingHistoryPending } from "~/src/presentation/components/custom/billing/billing-history-pending"
import { BillingOrders } from "~/src/presentation/components/custom/billing/billing-orders"
import { BillingSubscriptions } from "~/src/presentation/components/custom/billing/billing-subscriptions"
import { ManageBillingButton } from "~/src/presentation/components/custom/billing/manage-billing-button"

import { ROUTES } from "~/src/routes"

const BillingPage = (): JSX.Element => {
  const t = useTranslations("pages.billing")

  return (
    <div className="flex w-full flex-col gap-8 pb-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-statement font-semibold text-foreground">{t("metadata.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("metadata.description")}</p>
        </div>
        <Suspense>
          <ManageBillingButton />
        </Suspense>
      </header>
      <Suspense fallback={<BillingHistoryPending />}>
        <BillingSubscriptions />
        <BillingOrders />
      </Suspense>
    </div>
  )
}

const NAMESPACE = "pages.billing"

export const Route = createFileRoute("/app/billing")({
  component: BillingPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    void attemptAsync(() => context.queryClient.query({ ...currentOrdersQuery, staleTime: "static" }))
    void attemptAsync(() => context.queryClient.query({ ...currentSubscriptionsQuery, staleTime: "static" }))
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.APP.BILLING),
  pendingComponent: AppBillingPending,
  staticData: { namespaces: [NAMESPACE] },
})
