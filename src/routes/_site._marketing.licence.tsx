import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { pageHead } from "~/src/lib/seo/page-head"

import { LegalPage } from "~/src/presentation/components/custom/legal/legal-page"
import { LegalPending } from "~/src/presentation/components/custom/legal/legal-pending"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const LicencePage = (): JSX.Element => {
  const t = useTranslations("pages.legal.licence")

  return (
    <LegalPage
      lastUpdated={t("lastUpdated")}
      lead={t("description")}
      page={{ breadcrumb: t("breadcrumb"), description: t("metadata.description"), title: t("metadata.title") }}
      sections={[
        { text: t("sections.publicCode.body"), title: t("sections.publicCode.title") },
        { text: t("sections.paidMaterial.body"), title: t("sections.paidMaterial.title") },
        { text: t("sections.keys.body", { email: CONTACT_EMAIL }), title: t("sections.keys.title") },
        { text: t("sections.packages.body"), title: t("sections.packages.title") },
        { text: t("sections.output.body"), title: t("sections.output.title") },
        { text: t("sections.restrictions.body"), title: t("sections.restrictions.title") },
        { text: t("sections.dependencies.body"), title: t("sections.dependencies.title") },
        { text: t("sections.termination.body"), title: t("sections.termination.title") },
        { text: t("sections.warranty.body"), title: t("sections.warranty.title") },
        { text: t("sections.questions.body", { email: CONTACT_EMAIL }), title: t("sections.questions.title") },
      ]}
      title={t("title")}
    />
  )
}

export const Route = createFileRoute("/_site/_marketing/licence")({
  component: LicencePage,

  head: pageHead,
  pendingComponent: LegalPending,
  staticData: { namespace: NAMESPACES.PAGES.LEGAL.LICENCE },
})
