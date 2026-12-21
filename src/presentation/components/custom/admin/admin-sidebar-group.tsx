import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { AdminNavigationGroup } from "~/src/data/navigation"

import { cn } from "~/src/lib/cn"

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuLink,
} from "~/src/presentation/components/shadcn/sidebar"

import { ROUTES } from "~/src/routes"

export const AdminSidebarGroup = ({ group }: { readonly group: AdminNavigationGroup }): JSX.Element => {
  const t = useTranslations()
  const pathname = useLocation({ select: (location) => location.pathname })

  return (
    <SidebarGroup className="p-0">
      <SidebarGroupLabel className="h-7 px-2 text-label text-muted-foreground uppercase" id={`admin-sidebar-${group.key}`}>
        {t(`pages.admin.sidebar.groups.${group.key}`)}
      </SidebarGroupLabel>
      <fieldset aria-labelledby={`admin-sidebar-${group.key}`} className="min-w-0">
        <SidebarMenu className="gap-0.5">
          {group.items.map((item) => {
            const isActive = pathname === item.to || (item.to !== ROUTES.ADMIN.INDEX && pathname.startsWith(`${item.to}/`))
            const label = t(item.label)

            return (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuLink
                  activeOptions={{ exact: item.to === ROUTES.ADMIN.INDEX }}
                  className="relative h-8 gap-2.5 rounded-md px-2 text-body-sm transition-colors duration-200 ease-exp before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-transparent group-data-[collapsible=icon]:before:hidden data-active:font-medium data-active:before:bg-ring"
                  to={item.to}
                  isActive={isActive}
                  tooltip={label}
                >
                  <item.icon
                    aria-hidden
                    className={cn("size-4 transition-colors duration-200 ease-exp", {
                      "text-muted-foreground": !isActive,
                      "text-ring": isActive,
                    })}
                    strokeWidth={1.5}
                  />
                  <span className={cn({ "text-foreground": isActive, "text-sidebar-foreground/80": !isActive })}>{label}</span>
                </SidebarMenuLink>
              </SidebarMenuItem>
            )
          })}
        </SidebarMenu>
      </fieldset>
    </SidebarGroup>
  )
}
