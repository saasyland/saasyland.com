import type { JSX } from "react"

import { noop, useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { licenseSearchSchema } from "~/src/modules/license/license.zod"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { withdrawalContractQuery } from "~/src/modules/withdrawal/use-cases/get-withdrawal-contract"

import { onlyDeclaredSearch } from "~/src/lib/search-params"
import { pageHead } from "~/src/lib/seo"

import { AppLicensePending } from "~/src/presentation/components/custom/app/app-license-pending"
import { LicenseManagement } from "~/src/presentation/components/custom/app/license-management"
import { LicenseOverview } from "~/src/presentation/components/custom/app/license-overview"
import { LicensePurchase } from "~/src/presentation/components/custom/app/license-purchase"
import { loadLicenseSummary } from "~/src/presentation/components/custom/app/license-summary"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const LicensePage = (): JSX.Element => {
  const t = useTranslations("pages.license")

  const { checkoutId = "" } = Route.useSearch()

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  const isActive = license?.status === LICENSE_STATUS.ACTIVE

  return (
    <div className="flex w-full flex-col gap-8">
      <PageHeader description={t("metadata.description")} title={t("metadata.title")} />
      <LicenseOverview />
      {isActive && <LicenseManagement />}
      {!isActive && checkoutId.length === 0 && <LicensePurchase />}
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
    void context.queryClient.query({ ...withdrawalContractQuery, staleTime: "static" }).catch(noop)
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
