import type { JSX } from "react"

import { createFileRoute, linkOptions } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { newsletterSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscribers"

import { ADMIN_PAGE_CLASS } from "~/src/presentation/theme/layout"

import { pageHead } from "~/src/lib/seo"

import { AdminNewsletterComposePending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-compose-pending"
import { NewsletterIssueForm } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-form"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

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

const COMPOSE_NAMESPACE = "pages.admin.newsletter.compose"
const NAMESPACES = [COMPOSE_NAMESPACE, "pages.admin.newsletter", "newsletter-issue.validations"] as const

const PERMISSION: Permission = { newsletter: ["create"] }

export const Route = createFileRoute("/admin/newsletter_/compose")({
  beforeLoad: requirePermission(PERMISSION),
  component: NewsletterComposePage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: COMPOSE_NAMESPACE }),
      preloadNamespaces({ locale, namespaces: NAMESPACES, queryClient: context.queryClient }),
      context.queryClient.query({ ...newsletterSubscribersQuery, staleTime: "static" }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.NEWSLETTER.COMPOSE),
  pendingComponent: AdminNewsletterComposePending,
  staticData: { namespaces: NAMESPACES, permission: PERMISSION },
})
