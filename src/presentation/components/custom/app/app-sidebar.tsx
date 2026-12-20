import { type JSX, useState } from "react"

import { Link, getRouteApi, useLocation } from "@tanstack/react-router"
import { Keyboard, Mail, ShieldCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { APP_NAVIGATION, APP_RESOURCE_NAVIGATION } from "~/src/data/navigation"

import { cn } from "~/src/lib/cn"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuLink,
  useSidebar,
} from "~/src/presentation/components/shadcn/sidebar"

import { SignOutButton } from "~/src/presentation/components/custom/app/sign-out-button"
import { CourseProgressBadge } from "~/src/presentation/components/custom/courses/course-progress-badge"
import { KeyboardShortcutsDialog } from "~/src/presentation/components/custom/keyboard-shortcuts/keyboard-shortcuts-dialog"
import { LocaleSelect } from "~/src/presentation/components/custom/locale/locale-select"
import { Wordmark } from "~/src/presentation/components/custom/wordmark"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const route = getRouteApi("/app")

export const AppSidebar = (): JSX.Element => {
  const t = useTranslations()
  const pathname = useLocation({ select: (location) => location.pathname })
  const { user } = route.useRouteContext().session
  const { setOpenMobile } = useSidebar()
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false)
  const name = user.name === "" ? user.email : user.name

  const closeMobile = (): void => {
    setOpenMobile(false)
  }

  return (
    <>
      <Sidebar>
        <SidebarHeader className="h-14 justify-center border-b border-sidebar-border px-3 py-0">
          <Link
            className="flex h-9 items-center rounded-md px-2 transition-colors duration-200 hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={closeMobile}
            to={ROUTES.HOME}
          >
            <Wordmark />
          </Link>
        </SidebarHeader>
        <SidebarContent className="custom-scrollbar gap-6 px-2 pt-4">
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
                        <item.icon
                          aria-hidden
                          className={cn({ "text-muted-foreground": !isActive, "text-ring": isActive })}
                          strokeWidth={1.5}
                        />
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
                {hasPermission({ permission: { admin: ["access"] }, role: user.role }) && (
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
          <nav aria-label={t("pages.app.sidebar.navigation.resources")}>
            <SidebarGroup className="p-0">
              <p className="mb-1.5 px-2 text-label text-muted-foreground uppercase">{t("pages.app.sidebar.navigation.resources")}</p>
              <SidebarMenu className="gap-1">
                {APP_RESOURCE_NAVIGATION.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuLink className="h-9 gap-2.5 text-body-sm text-muted-foreground" to={item.to} onPress={closeMobile}>
                      <item.icon aria-hidden strokeWidth={1.5} />
                      <span>{t(item.label)}</span>
                    </SidebarMenuLink>
                  </SidebarMenuItem>
                ))}
                <SidebarMenuItem>
                  <SidebarMenuButton className="h-9 gap-2.5 text-body-sm text-muted-foreground" href={`mailto:${CONTACT_EMAIL}`}>
                    <Mail aria-hidden strokeWidth={1.5} />
                    <span>{t("pages.app.sidebar.navigation.support")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    className="h-9 gap-2.5 text-body-sm text-muted-foreground"
                    onPress={() => {
                      closeMobile()
                      setIsShortcutsOpen(true)
                    }}
                  >
                    <Keyboard aria-hidden strokeWidth={1.5} />
                    <span>{t("components.custom.keyboard-shortcuts.title")}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          </nav>
        </SidebarContent>
        <SidebarFooter className="gap-3 border-t border-sidebar-border p-3">
          <LocaleSelect />
          <section aria-label={t("pages.app.sidebar.account.label")} className="flex min-w-0 items-center gap-2.5">
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-body-sm font-semibold">
              {name.charAt(0).toUpperCase()}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-body-sm font-medium">{name}</span>
              <span className="truncate text-spec text-muted-foreground">{user.email}</span>
            </div>
            <SignOutButton />
          </section>
        </SidebarFooter>
      </Sidebar>
      <KeyboardShortcutsDialog isOpen={isShortcutsOpen} onOpenChange={setIsShortcutsOpen} />
    </>
  )
}
