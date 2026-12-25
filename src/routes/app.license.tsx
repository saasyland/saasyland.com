import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { licenseSearchSchema } from "~/src/modules/license/license.zod"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { withdrawalContractQuery } from "~/src/modules/withdrawal/use-cases/get-withdrawal-contract"

import { loadLicenseSummary } from "~/src/lib/license-summary"
import { attemptAsync } from "~/src/lib/result"
import { onlyDeclaredSearch } from "~/src/lib/search-params"
import { pageHead } from "~/src/lib/seo"

import { AppLicensePending } from "~/src/presentation/components/custom/app/app-license-pending"
import { LicenseOverview } from "~/src/presentation/components/custom/app/license-overview"
import { LicensePlan } from "~/src/presentation/components/custom/app/license-plan"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const LicensePage = (): JSX.Element => {
  const t = useTranslations("pages.license")

  return (
    <div className="flex w-full flex-col gap-8">
      <PageHeader description={t("metadata.description")} title={t("metadata.title")} />
      <LicenseOverview />
      <LicensePlan />
    </div>
  )
}

const NAMESPACE = "pages.license"

export const Route = createFileRoute("/app/license")({
  validateSearch: licenseSearchSchema,
  search: { middlewares: [onlyDeclaredSearch(licenseSearchSchema)] },
  component: LicensePage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    void attemptAsync(() => context.queryClient.query({ ...withdrawalContractQuery, staleTime: "static" }))
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      loadLicenseSummary({ queryClient: context.queryClient }),
      context.queryClient.query({ ...currentLicenseKeyQuery, staleTime: "static" }),
      context.queryClient.query(catalogueQuery({ locale })),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.APP.LICENSE),
  pendingComponent: AppLicensePending,
  staticData: { namespaces: [NAMESPACE] },
})
