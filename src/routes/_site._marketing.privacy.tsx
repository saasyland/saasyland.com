import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { SIDEBAR } from "~/src/modules/_core/constants/sidebar"

import { pageHead } from "~/src/lib/seo/page-head"

import { LegalPage } from "~/src/presentation/components/custom/legal/legal-page"
import { LegalPending } from "~/src/presentation/components/custom/legal/legal-pending"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const PrivacyPage = (): JSX.Element => {
  const t = useTranslations("pages.legal.privacy")

  const values = {
    cookieDays: AFFONSO.TERMS.COOKIE_DAYS,
    email: CONTACT_EMAIL,
    gridDays: TABLE.COOKIE.DAYS,
    program: AFFONSO.PROGRAM,
    sidebarDays: SIDEBAR.COOKIE.DAYS,
  }

  return (
    <LegalPage
      lastUpdated={t("lastUpdated")}
      lead={t("description")}
      page={{ breadcrumb: t("breadcrumb"), description: t("metadata.description"), title: t("metadata.title") }}
      sections={[
        { text: t("sections.controller.body", values), title: t("sections.controller.title") },
        { text: t("sections.collection.body", values), title: t("sections.collection.title") },
        { text: t("sections.purposes.body"), title: t("sections.purposes.title") },
        { text: t("sections.basis.body"), title: t("sections.basis.title") },
        { text: t("sections.providers.body", values), title: t("sections.providers.title") },
        { text: t("sections.retention.body"), title: t("sections.retention.title") },
        { text: t("sections.cookies.body", values), title: t("sections.cookies.title") },
        { text: t("sections.rights.body", values), title: t("sections.rights.title") },
        { text: t("sections.changes.body"), title: t("sections.changes.title") },
      ]}
      title={t("title")}
    />
  )
}

export const Route = createFileRoute("/_site/_marketing/privacy")({
  component: PrivacyPage,

  head: pageHead,
  pendingComponent: LegalPending,
  staticData: { namespace: NAMESPACES.PAGES.LEGAL.PRIVACY },
})
