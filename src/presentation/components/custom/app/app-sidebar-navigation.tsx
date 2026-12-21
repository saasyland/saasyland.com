import type { JSX } from "react"

import { getRouteApi, useLocation } from "@tanstack/react-router"
import { ShieldCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { APP_NAVIGATION } from "~/src/data/navigation"

import { cn } from "~/src/lib/cn"

import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuItem,
  SidebarMenuLink,
  useSidebar,
} from "~/src/presentation/components/shadcn/sidebar"

import { CourseProgressBadge } from "~/src/presentation/components/custom/courses/course-progress-badge"

import { ROUTES } from "~/src/routes"

const route = getRouteApi("/app")

export const AppSidebarNavigation = (): JSX.Element => {
  const t = useTranslations()
  const pathname = useLocation({ select: (location) => location.pathname })
  const { role } = route.useRouteContext().session.user
  const { setOpenMobile } = useSidebar()

  const closeMobile = (): void => {
    setOpenMobile(false)
  }

  return (
    <nav aria-label={t("pages.app.sidebar.navigation.label")}>
      <SidebarGroup className="p-0">
        <SidebarMenu className="gap-1">
          {APP_NAVIGATION.map((item) => {
            const isActive = pathname === item.to || (item.to !== ROUTES.APP.INDEX && pathname.startsWith(`${item.to}/`))

            return (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuLink
                  activeOptions={{ exact: item.to === ROUTES.APP.INDEX }}
                  className="h-9 gap-2.5 rounded-md px-2 text-body-sm data-active:font-medium"
                  to={item.to}
                  isActive={isActive}
                  onPress={closeMobile}
                >
                  <item.icon aria-hidden className={cn({ "text-muted-foreground": !isActive, "text-ring": isActive })} strokeWidth={1.5} />
                  <span>{t(item.label)}</span>
                </SidebarMenuLink>
                {item.to === ROUTES.COURSES && (
                  <SidebarMenuBadge>
                    <CourseProgressBadge />
                  </SidebarMenuBadge>
                )}
              </SidebarMenuItem>
            )
          })}
          {hasPermission({ permission: { admin: ["access"] }, role }) && (
            <SidebarMenuItem>
              <SidebarMenuLink className="h-9 gap-2.5 rounded-md px-2 text-body-sm" onPress={closeMobile} to={ROUTES.ADMIN.INDEX}>
                <ShieldCheck aria-hidden className="text-muted-foreground" strokeWidth={1.5} />
                <span>{t("pages.app.sidebar.navigation.adminConsole")}</span>
              </SidebarMenuLink>
            </SidebarMenuItem>
          )}
        </SidebarMenu>
      </SidebarGroup>
    </nav>
  )
}
