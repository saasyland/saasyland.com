import type { JSX } from "react"

import { Outlet, createFileRoute, useLocation } from "@tanstack/react-router"
import { SquarePen } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import { Tabs, TabsContent } from "~/src/presentation/components/shadcn/tabs"

import { AdminNewsletterPending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-pending"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"
import { PageHeaderTabs } from "~/src/presentation/components/custom/page/page-header-tabs"

import { ROUTES } from "~/src/routes"

const AdminNewsletterLayout = (): JSX.Element => {
  const t = useTranslations("pages.admin.newsletter")
  const pathname = useLocation({ select: (location) => location.pathname })
  const selectedTab = ADMIN_NAVIGATION.NEWSLETTER_TABS.find((tab) => tab.to === pathname)?.to ?? ROUTES.ADMIN.NEWSLETTER.INDEX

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
        tabs={<PageHeaderTabs tabs={ADMIN_NAVIGATION.NEWSLETTER_TABS} />}
        title={t("title")}
      />

      <TabsContent className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8" id={selectedTab}>
        <Outlet />
      </TabsContent>
    </Tabs>
  )
}

export const Route = createFileRoute("/admin/newsletter")({
  beforeLoad: requirePermission({ newsletter: ["read"] }),
  component: AdminNewsletterLayout,
  pendingComponent: AdminNewsletterPending,
  staticData: { sharedNamespaces: [NAMESPACES.PAGES.ADMIN.NEWSLETTER.INDEX] },
})
