import type { JSX, ReactNode } from "react"

import { Link, createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"

import { pageHead } from "~/src/lib/seo/page-head"
import { followAttributes } from "~/src/lib/seo/seo"

import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { WebPageStructuredData } from "~/src/presentation/components/custom/document/web-page-structured-data"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"
import { WithdrawalForm } from "~/src/presentation/components/custom/withdrawal/withdrawal-form"
import { WithdrawalPending } from "~/src/presentation/components/custom/withdrawal/withdrawal-pending"

import { LEGAL_LINK_CLASS } from "~/src/presentation/styles/classes/links"

import { ROUTES } from "~/src/routes"

const RIGHTS_TAGS = {
  days: REFUND_TERMS.WITHDRAWAL_DAYS,

  refunds: (chunks: ReactNode) => (
    <Link className={LEGAL_LINK_CLASS} to={ROUTES.REFUNDS}>
      {chunks}
    </Link>
  ),
}

const ACCOUNT_TAGS = {
  license: (chunks: ReactNode) => (
    <Link {...followAttributes(ROUTES.APP.LICENSE)} className={LEGAL_LINK_CLASS} to={ROUTES.APP.LICENSE}>
      {chunks}
    </Link>
  ),
}

const WithdrawalPage = (): JSX.Element => {
  const t = useTranslations("pages.withdrawal")

  return (
    <>
      <WebPageStructuredData breadcrumb={t("breadcrumb")} description={t("metadata.description")} title={t("metadata.title")} />
      <ContentPage lead={t("description")} title={t("title")}>
        <div className="mt-12 flex max-w-3xl flex-col gap-8">
          <p className="text-sm leading-relaxed text-pretty text-muted-foreground">{t.rich("rights", RIGHTS_TAGS)}</p>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{t("form.title")}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <WithdrawalForm />
            </CardContent>
          </Card>
          <p className="text-sm text-muted-foreground">{t.rich("account", ACCOUNT_TAGS)}</p>
        </div>
      </ContentPage>
    </>
  )
}

export const Route = createFileRoute("/_site/_marketing/withdrawal")({
  component: WithdrawalPage,

  head: pageHead,
  pendingComponent: WithdrawalPending,
  staticData: { namespace: NAMESPACES.PAGES.WITHDRAWAL },
})
