import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { buildWebPageStructuredData, pageHead } from "~/src/lib/seo/seo"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"
import { LegalPending } from "~/src/presentation/components/custom/legal/legal-pending"
import { LegalSection } from "~/src/presentation/components/custom/legal/legal-section"
import { LegalSections } from "~/src/presentation/components/custom/legal/legal-sections"
import { WITHDRAWAL_TAGS } from "~/src/presentation/components/custom/legal/withdrawal-tags"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

import { ROUTES } from "~/src/routes"

const SECTIONS = [
  "beforeUse",
  "afterUse",
  "withdrawal",
  "withdrawalFunction",
  "usage",
  "request",
  "processing",
  "chargebacks",
  "freeServices",
] as const

const RefundsPage = (): JSX.Element => {
  const t = useTranslations("pages.legal.refunds")

  return (
    <>
      <StructuredData
        data={buildWebPageStructuredData({
          breadcrumb: t("breadcrumb"),
          description: t("metadata.description"),
          locale: getCurrentLocale(),
          pathname: ROUTES.REFUNDS,
          title: t("metadata.title"),
        })}
      />
      <ContentPage lead={t("description")} title={t("title")}>
        <LegalSections lastUpdated={t("lastUpdated")}>
          {SECTIONS.map((section) => (
            <LegalSection key={section} title={t(`sections.${section}.title`)}>
              {t.rich(`sections.${section}.body`, WITHDRAWAL_TAGS)}
            </LegalSection>
          ))}
        </LegalSections>
      </ContentPage>
    </>
  )
}

const NAMESPACE = "pages.legal.refunds"

export const Route = createFileRoute("/_site/_marketing/refunds")({
  component: RefundsPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.REFUNDS),
  pendingComponent: LegalPending,
  staticData: { namespaces: [NAMESPACE] },
})
