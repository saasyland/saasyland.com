import type { JSX } from "react"

import { Outlet, createFileRoute, useLocation } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { USER_TABS } from "~/src/data/navigation"

import { Tabs, TabsContent } from "~/src/presentation/components/shadcn/tabs"

import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"
import { UserTabs } from "~/src/presentation/components/custom/admin/users/user-tabs"
import { PageHeader } from "~/src/presentation/components/custom/page-header"

import { ROUTES } from "~/src/routes"

const AdminUsersLayout = (): JSX.Element => {
  const t = useTranslations()
  const pathname = useLocation({ select: (location) => location.pathname })
  const selectedTab = USER_TABS.find((tab) => tab.to === pathname)?.to ?? ROUTES.ADMIN.USERS.ALL

  return (
    <Tabs className="min-h-0 w-full flex-1 animate-in gap-0 duration-500 fade-in-50" selectedKey={selectedTab}>
      <PageHeader description={t("pages.admin.users.description")} tabs={<UserTabs />} title={t("pages.admin.users.title")} />

      <TabsContent className="flex min-h-0 flex-1 flex-col overflow-hidden pt-8" id={selectedTab}>
        <Outlet />
      </TabsContent>
    </Tabs>
  )
}

const NAMESPACES = ["pages.admin.customers", "pages.admin.orders", "pages.admin.users", "pages.admin.users.license"] as const

const PERMISSION: Permission = { user: ["list"] }

export const Route = createFileRoute("/admin/users")({
  beforeLoad: requirePermission(PERMISSION),
  component: AdminUsersLayout,
  loader: ({ context }) => preloadNamespaces({ locale: getCurrentLocale(), namespaces: NAMESPACES, queryClient: context.queryClient }),
  pendingComponent: AdminUsersPending,
  staticData: { namespaces: NAMESPACES, permission: PERMISSION },
})
