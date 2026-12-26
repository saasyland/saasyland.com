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
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const SECTIONS = [
  "publicCode",
  "paidMaterial",
  "keys",
  "packages",
  "output",
  "restrictions",
  "dependencies",
  "termination",
  "warranty",
  "questions",
] as const

const LicencePage = (): JSX.Element => {
  const t = useTranslations("pages.legal.licence")

  return (
    <>
      <StructuredData
        data={buildWebPageStructuredData({
          breadcrumb: t("breadcrumb"),
          description: t("metadata.description"),
          locale: getCurrentLocale(),
          pathname: ROUTES.LICENCE,
          title: t("metadata.title"),
        })}
      />
      <ContentPage lead={t("description")} title={t("title")}>
        <LegalSections lastUpdated={t("lastUpdated")}>
          {SECTIONS.map((section) => (
            <LegalSection key={section} title={t(`sections.${section}.title`)}>
              {t(`sections.${section}.body`, { email: CONTACT_EMAIL })}
            </LegalSection>
          ))}
        </LegalSections>
      </ContentPage>
    </>
  )
}

const NAMESPACE = "pages.legal.licence"

export const Route = createFileRoute("/_site/_marketing/licence")({
  component: LicencePage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.LICENCE),
  pendingComponent: LegalPending,
  staticData: { namespaces: [NAMESPACE] },
})
