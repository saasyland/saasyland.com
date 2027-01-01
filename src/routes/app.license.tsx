import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { catalogueQuery } from "~/src/modules/course/use-cases/get-catalogue"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import { loadLicenseSummary } from "~/src/modules/license/use-cases/load-license-summary"
import { withdrawalContractQuery } from "~/src/modules/withdrawal/use-cases/get-withdrawal-contract"

import { attemptAsync } from "~/src/lib/errors/result"
import { onlyDeclaredSearch } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/page-head"

import { AppLicensePending } from "~/src/presentation/components/custom/app/license/app-license-pending"
import { LicenseOverview } from "~/src/presentation/components/custom/app/license/license-overview"
import { LicensePlan } from "~/src/presentation/components/custom/app/license/license-plan"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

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

export const Route = createFileRoute("/app/license")({
  validateSearch: licenseZodSchemas.licenseSearch,
  search: { middlewares: [onlyDeclaredSearch(licenseZodSchemas.licenseSearch)] },
  component: LicensePage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    void attemptAsync(() => context.queryClient.query({ ...withdrawalContractQuery, staleTime: "static" }))
    await Promise.all([
      loadLicenseSummary({ queryClient: context.queryClient }),
      context.queryClient.query({ ...currentLicenseKeyQuery, staleTime: "static" }),
      context.queryClient.query({ ...catalogueQuery({ locale }), staleTime: "static" }),
    ])
  },

  head: pageHead,
  pendingComponent: AppLicensePending,
  staticData: { namespace: NAMESPACES.PAGES.LICENSE },
})
