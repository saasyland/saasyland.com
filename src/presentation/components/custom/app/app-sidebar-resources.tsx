import type { JSX } from "react"

import { Keyboard, Mail } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { APP_NAVIGATION } from "~/src/modules/_core/constants/app-navigation"

import { SidebarGroup, SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "~/src/presentation/components/shadcn/sidebar"
import { SidebarMenuLink } from "~/src/presentation/components/shadcn/sidebar/sidebar-menu-link"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

export const AppSidebarResources = ({ onOpenShortcuts }: { readonly onOpenShortcuts: () => void }): JSX.Element => {
  const t = useTranslations()
  const { setOpenMobile } = useSidebar()

  const closeMobile = (): void => {
    setOpenMobile(false)
  }

  return (
    <nav aria-label={t("pages.app.sidebar.navigation.resources")}>
      <SidebarGroup className="p-0">
        <p className="mb-1.5 px-2 text-label text-muted-foreground uppercase">{t("pages.app.sidebar.navigation.resources")}</p>
        <SidebarMenu className="gap-1">
          {APP_NAVIGATION.RESOURCES.map((item) => (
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
                onOpenShortcuts()
              }}
            >
              <Keyboard aria-hidden strokeWidth={1.5} />
              <span>{t("components.custom.keyboard-shortcuts.title")}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    </nav>
  )
}
