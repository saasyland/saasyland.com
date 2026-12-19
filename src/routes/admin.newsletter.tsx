import type { JSX } from "react"

import { Outlet, createFileRoute, useLocation } from "@tanstack/react-router"
import { SquarePen } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { NEWSLETTER_TABS } from "~/src/data/newsletter"

import { LinkButton } from "~/src/presentation/components/shadcn/button"
import { Tabs, TabsContent } from "~/src/presentation/components/shadcn/tabs"

import { AdminNewsletterPending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-pending"
import { NewsletterTabs } from "~/src/presentation/components/custom/admin/newsletter/newsletter-tabs"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const AdminNewsletterLayout = (): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter")
  const pathname = useLocation({ select: (location) => location.pathname })
  const selectedTab = NEWSLETTER_TABS.find((tab) => tab.to === pathname)?.to ?? ROUTES.ADMIN.NEWSLETTER.INDEX

  return (
    <Tabs className="min-h-0 w-full flex-1 animate-in gap-0 duration-500 fade-in-50" selectedKey={selectedTab}>
      <PageHeader
        actions={
          <LinkButton className="h-9 gap-2" size="sm" to={ROUTES.ADMIN.NEWSLETTER.COMPOSE}>
            <SquarePen aria-hidden className="size-4" />
            {t("newIssue")}
          </LinkButton>
        }
        description={t("description")}
        tabs={<NewsletterTabs />}
        title={t("title")}
      />

      <TabsContent className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8" id={selectedTab}>
        <Outlet />
      </TabsContent>
    </Tabs>
  )
}

const NAMESPACES = ["pages.admin.newsletter"] as const

const PERMISSION: Permission = { newsletter: ["read"] }

export const Route = createFileRoute("/admin/newsletter")({
  beforeLoad: requirePermission(PERMISSION),
  component: AdminNewsletterLayout,
  loader: ({ context }) => preloadNamespaces({ locale: getCurrentLocale(), namespaces: NAMESPACES, queryClient: context.queryClient }),
  pendingComponent: AdminNewsletterPending,
  staticData: { namespaces: NAMESPACES, permission: PERMISSION },
})
