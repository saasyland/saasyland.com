import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { pageHead } from "~/src/lib/seo/page-head"

import { LegalPage } from "~/src/presentation/components/custom/legal/legal-page"
import { LegalPending } from "~/src/presentation/components/custom/legal/legal-pending"
import { WITHDRAWAL_TAGS } from "~/src/presentation/components/custom/legal/withdrawal-tags"

const TermsPage = (): JSX.Element => {
  const t = useTranslations("pages.legal.terms")

  return (
    <LegalPage
      lastUpdated={t("lastUpdated")}
      lead={t("description")}
      page={{ breadcrumb: t("breadcrumb"), description: t("metadata.description"), title: t("metadata.title") }}
      sections={[
        { text: t.rich("sections.operator.body", WITHDRAWAL_TAGS), title: t("sections.operator.title") },
        { text: t("sections.accounts.body"), title: t("sections.accounts.title") },
        { text: t("sections.purchases.body"), title: t("sections.purchases.title") },
        { text: t("sections.payments.body"), title: t("sections.payments.title") },
        { text: t("sections.licence.body"), title: t("sections.licence.title") },
        { text: t("sections.conduct.body"), title: t("sections.conduct.title") },
        { text: t.rich("sections.refunds.body", WITHDRAWAL_TAGS), title: t("sections.refunds.title") },
        { text: t("sections.responsibility.body"), title: t("sections.responsibility.title") },
        { text: t.rich("sections.law.body", WITHDRAWAL_TAGS), title: t("sections.law.title") },
      ]}
      title={t("title")}
    />
  )
}

export const Route = createFileRoute("/_site/_marketing/terms")({
  component: TermsPage,

  head: pageHead,
  pendingComponent: LegalPending,
  staticData: { namespace: NAMESPACES.PAGES.LEGAL.TERMS },
})
