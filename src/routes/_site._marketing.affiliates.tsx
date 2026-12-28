import type { JSX, ReactNode } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { CLI } from "~/src/modules/_core/constants/cli"

import { useFormat } from "~/src/hooks/intl/use-format"

import { pageHead } from "~/src/lib/seo/page-head"

import { LegalPage } from "~/src/presentation/components/custom/legal/legal-page"
import { LegalPending } from "~/src/presentation/components/custom/legal/legal-pending"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const PORTAL_TAGS = {
  link: (chunks: ReactNode) => (
    <a
      className="text-foreground underline underline-offset-4 hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      href={AFFONSO.PORTAL_URL}
    >
      {chunks}
    </a>
  ),

  portal: new URL(AFFONSO.PORTAL_URL).host,
}

const AffiliatesPage = (): JSX.Element => {
  const t = useTranslations("pages.legal.affiliates")
  const format = useFormat()

  const terms = {
    ...CLI.GENERATION_VALUES,
    commission: AFFONSO.TERMS.COMMISSION_PERCENT,
    cookieDays: AFFONSO.TERMS.COOKIE_DAYS,
    email: CONTACT_EMAIL,
    holdDays: AFFONSO.TERMS.HOLD_DAYS,
    minimumPayout: format.currency({
      amount: AFFONSO.TERMS.MINIMUM_PAYOUT,
      currency: AFFONSO.TERMS.PAYOUT_CURRENCY,
      format: I18N.FORMATS.number.price,
    }),
    program: AFFONSO.PROGRAM,
  }

  return (
    <LegalPage
      lastUpdated={t("lastUpdated")}
      lead={t("description", terms)}
      page={{ breadcrumb: t("breadcrumb"), description: t("metadata.description"), title: t("metadata.title") }}
      sections={[
        { text: t("sections.commission.body", terms), title: t("sections.commission.title") },
        { text: t("sections.attribution.body", terms), title: t("sections.attribution.title") },
        { text: t("sections.verification.body"), title: t("sections.verification.title") },
        { text: t("sections.payouts.body", terms), title: t("sections.payouts.title") },
        { text: t("sections.refunds.body"), title: t("sections.refunds.title") },
        { text: t("sections.rules.body"), title: t("sections.rules.title") },
        { text: t("sections.buyers.body"), title: t("sections.buyers.title") },
        { text: t("sections.changes.body"), title: t("sections.changes.title") },
        { text: t.rich("sections.join.body", { ...terms, ...PORTAL_TAGS }), title: t("sections.join.title") },
      ]}
      title={t("title")}
    />
  )
}

export const Route = createFileRoute("/_site/_marketing/affiliates")({
  component: AffiliatesPage,

  head: pageHead,
  pendingComponent: LegalPending,
  staticData: { namespace: NAMESPACES.PAGES.LEGAL.AFFILIATES },
})
