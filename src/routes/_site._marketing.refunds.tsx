import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { pageHead } from "~/src/lib/seo/page-head"

import { LegalPage } from "~/src/presentation/components/custom/legal/legal-page"
import { LegalPending } from "~/src/presentation/components/custom/legal/legal-pending"
import { WITHDRAWAL_TAGS } from "~/src/presentation/components/custom/legal/withdrawal-tags"

const RefundsPage = (): JSX.Element => {
  const t = useTranslations("pages.legal.refunds")

  return (
    <LegalPage
      lastUpdated={t("lastUpdated")}
      lead={t("description")}
      page={{ breadcrumb: t("breadcrumb"), description: t("metadata.description"), title: t("metadata.title") }}
      sections={[
        { text: t.rich("sections.beforeUse.body", WITHDRAWAL_TAGS), title: t("sections.beforeUse.title") },
        { text: t.rich("sections.afterUse.body", WITHDRAWAL_TAGS), title: t("sections.afterUse.title") },
        { text: t.rich("sections.withdrawal.body", WITHDRAWAL_TAGS), title: t("sections.withdrawal.title") },
        { text: t.rich("sections.withdrawalFunction.body", WITHDRAWAL_TAGS), title: t("sections.withdrawalFunction.title") },
        { text: t("sections.usage.body"), title: t("sections.usage.title") },
        { text: t.rich("sections.request.body", WITHDRAWAL_TAGS), title: t("sections.request.title") },
        { text: t("sections.processing.body"), title: t("sections.processing.title") },
        { text: t("sections.chargebacks.body"), title: t("sections.chargebacks.title") },
        { text: t("sections.freeServices.body"), title: t("sections.freeServices.title") },
      ]}
      title={t("title")}
    />
  )
}

export const Route = createFileRoute("/_site/_marketing/refunds")({
  component: RefundsPage,

  head: pageHead,
  pendingComponent: LegalPending,
  staticData: { namespace: NAMESPACES.PAGES.LEGAL.REFUNDS },
})
