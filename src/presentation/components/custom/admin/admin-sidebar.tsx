import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { useAdminNavigation } from "~/src/hooks/admin/use-admin-navigation"

import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader } from "~/src/presentation/components/shadcn/sidebar"

import { AdminSidebarGroup } from "~/src/presentation/components/custom/admin/admin-sidebar-group"
import { UserWidget } from "~/src/presentation/components/custom/admin/user-widget"
import { Wordmark } from "~/src/presentation/components/custom/navigation/wordmark"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const AdminSidebar = (): JSX.Element => {
  const t = useTranslations()
  const navigation = useAdminNavigation()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border px-3 py-0 group-data-[collapsible=icon]:px-2">
        <Link
          aria-label={APP_NAME}
          className="flex h-9 items-center rounded-md px-2 transition-colors duration-200 ease-exp group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          to={ROUTES.HOME}
        >
          <Wordmark aria-hidden className="group-data-[collapsible=icon]:[&>span]:hidden" />
        </Link>
      </SidebarHeader>

      <SidebarContent className="custom-scrollbar px-2 pt-3">
        <nav aria-label={t("pages.admin.sidebar.navigationLabel")} className="flex flex-col gap-3">
          {navigation.map((group) => (
            <AdminSidebarGroup group={group} key={group.key} />
          ))}
        </nav>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2">
        <UserWidget />
      </SidebarFooter>
    </Sidebar>
  )
}
