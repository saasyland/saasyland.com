import type { JSX } from "react"

import { createFileRoute, linkOptions } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { newsletterSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscribers"

import { pageHead } from "~/src/lib/seo/page-head"

import { AdminNewsletterComposePending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-compose-pending"
import { NewsletterIssueForm } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-form"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/styles/classes/page"

import { ROUTES } from "~/src/routes"

const NewsletterComposePage = (): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter.compose")

  return (
    <div className={ADMIN_PAGE_CLASS}>
      <PageHeader
        back={{ label: t("back"), link: linkOptions({ to: ROUTES.ADMIN.NEWSLETTER.ISSUES }) }}
        description={t("description")}
        title={t("title")}
      />
      <NewsletterIssueForm />
    </div>
  )
}

export const Route = createFileRoute("/admin/newsletter_/compose")({
  beforeLoad: requirePermission({ newsletter: ["create"] }),
  component: NewsletterComposePage,

  loader: async ({ context }) => {
    await context.queryClient.query({ ...newsletterSubscribersQuery, staleTime: "static" })
  },

  head: pageHead,
  pendingComponent: AdminNewsletterComposePending,
  staticData: {
    namespace: NAMESPACES.PAGES.ADMIN.NEWSLETTER.COMPOSE,
    sharedNamespaces: [NAMESPACES.PAGES.ADMIN.NEWSLETTER.INDEX, NAMESPACES.NEWSLETTER_ISSUE.VALIDATIONS],
  },
})
