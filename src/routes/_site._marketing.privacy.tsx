import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { DATA_GRID_COOKIE } from "~/src/modules/_core/constants/data-grid"
import { SIDEBAR_COOKIE } from "~/src/modules/_core/constants/sidebar"

import { AFFILIATE_PROGRAM, AFFILIATE_TERMS } from "~/src/data/affiliates"

import { buildWebPageStructuredData, pageHead } from "~/src/lib/seo/seo"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"
import { LegalPending } from "~/src/presentation/components/custom/legal/legal-pending"
import { LegalSection } from "~/src/presentation/components/custom/legal/legal-section"
import { LegalSections } from "~/src/presentation/components/custom/legal/legal-sections"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const SECTIONS = ["controller", "collection", "purposes", "basis", "providers", "retention", "cookies", "rights", "changes"] as const

const PrivacyPage = (): JSX.Element => {
  const t = useTranslations("pages.legal.privacy")

  return (
    <>
      <StructuredData
        data={buildWebPageStructuredData({
          breadcrumb: t("breadcrumb"),
          description: t("metadata.description"),
          locale: getCurrentLocale(),
          pathname: ROUTES.PRIVACY,
          title: t("metadata.title"),
        })}
      />
      <ContentPage lead={t("description")} title={t("title")}>
        <LegalSections lastUpdated={t("lastUpdated")}>
          {SECTIONS.map((section) => (
            <LegalSection key={section} title={t(`sections.${section}.title`)}>
              {t(`sections.${section}.body`, {
                cookieDays: AFFILIATE_TERMS.COOKIE_DAYS,
                email: CONTACT_EMAIL,
                gridDays: DATA_GRID_COOKIE.DAYS,
                program: AFFILIATE_PROGRAM,
                sidebarDays: SIDEBAR_COOKIE.DAYS,
              })}
            </LegalSection>
          ))}
        </LegalSections>
      </ContentPage>
    </>
  )
}

const NAMESPACE = "pages.legal.privacy"

export const Route = createFileRoute("/_site/_marketing/privacy")({
  component: PrivacyPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.PRIVACY),
  pendingComponent: LegalPending,
  staticData: { namespaces: [NAMESPACE] },
})
