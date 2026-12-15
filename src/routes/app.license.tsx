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

import { LICENSE_PAGE_GRID_CLASS } from "~/src/data/license"

import { onlyDeclaredSearch } from "~/src/lib/search-params"
import { pageHead } from "~/src/lib/seo"

import { CheckoutActivation } from "~/src/presentation/components/custom/app/checkout-activation"
import { ChosenTier } from "~/src/presentation/components/custom/app/chosen-tier"
import { GetStarted } from "~/src/presentation/components/custom/app/get-started"
import { LicenseActivations } from "~/src/presentation/components/custom/app/license-activations"
import { LicenseCard, LicenseCommands, LicenseDetails } from "~/src/presentation/components/custom/app/license-card"
import { LicenseOffer } from "~/src/presentation/components/custom/app/license-offer"
import { AppLicensePending } from "~/src/presentation/components/custom/app/license-pending"
import { hasIssuedKey, loadLicenseSummary } from "~/src/presentation/components/custom/app/license-summary"
import { UpgradeOffer } from "~/src/presentation/components/custom/app/upgrade-offer"
import { WithdrawalCard } from "~/src/presentation/components/custom/app/withdrawal-card"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const LicensePage = (): JSX.Element => {
  const t = useTranslations("pages.license")

  const { checkoutId, tier } = Route.useSearch()

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  const hasActiveLicense = license?.status === LICENSE_STATUS.ACTIVE
  const isBuying = checkoutId === undefined && !hasActiveLicense
  const isUpgrading = checkoutId === undefined && hasActiveLicense && tier !== undefined
  const showsLicense = license !== undefined && (hasActiveLicense || checkoutId === undefined)

  return (
    <div className="flex w-full flex-col gap-8">
      <PageHeader description={t("metadata.description")} title={t("metadata.title")} />
      {checkoutId !== undefined && <CheckoutActivation checkoutId={checkoutId} tier={tier} />}
      {isBuying && tier !== undefined && <ChosenTier tier={tier} />}
      {isUpgrading && <UpgradeOffer tier={tier} />}
      {showsLicense && (
        <div className={LICENSE_PAGE_GRID_CLASS}>
          <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
            <LicenseCard />
            {hasIssuedKey(license) && <LicenseActivations polarLicenseKeyId={license.polarLicenseKeyId} tier={license.tier} />}
            {hasActiveLicense && checkoutId === undefined && <GetStarted includesKey={false} />}
            <LicenseCommands />
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <LicenseDetails />
            {hasActiveLicense && <WithdrawalCard />}
          </div>
        </div>
      )}
      {isBuying && <LicenseOffer />}
    </div>
  )
}

const NAMESPACE = "pages.license"

export const Route = createFileRoute("/app/license")({
  validateSearch: licenseSearchSchema,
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
  search: { middlewares: [onlyDeclaredSearch(licenseSearchSchema)] },
  staticData: { namespaces: [NAMESPACE] },
})
