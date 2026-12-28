import type { JSX } from "react"

import { Outlet, createFileRoute, useLocation } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"

import { Tabs, TabsContent } from "~/src/presentation/components/shadcn/tabs"

import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"
import { PageHeaderTabs } from "~/src/presentation/components/custom/page/page-header-tabs"

import { ROUTES } from "~/src/routes"

const AdminUsersLayout = (): JSX.Element => {
  const t = useTranslations()
  const pathname = useLocation({ select: (location) => location.pathname })
  const selectedTab = ADMIN_NAVIGATION.USER_TABS.find((tab) => tab.to === pathname)?.to ?? ROUTES.ADMIN.USERS.ALL

  return (
    <Tabs className="min-h-0 w-full flex-1 animate-in gap-0 duration-500 fade-in-50" selectedKey={selectedTab}>
      <PageHeader
        description={t("pages.admin.users.description")}
        tabs={<PageHeaderTabs tabs={ADMIN_NAVIGATION.USER_TABS} />}
        title={t("pages.admin.users.title")}
      />

      <TabsContent className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8" id={selectedTab}>
        <Outlet />
      </TabsContent>
    </Tabs>
  )
}

export const Route = createFileRoute("/admin/users")({
  beforeLoad: requirePermission({ user: ["list"] }),
  component: AdminUsersLayout,
  pendingComponent: AdminUsersPending,
  staticData: {
    sharedNamespaces: [
      NAMESPACES.PAGES.ADMIN.CUSTOMERS,
      NAMESPACES.PAGES.ADMIN.ORDERS,
      NAMESPACES.PAGES.ADMIN.USERS.INDEX,
      NAMESPACES.PAGES.ADMIN.USERS.LICENSE,
    ],
  },
})
