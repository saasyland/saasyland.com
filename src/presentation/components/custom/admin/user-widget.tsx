import { type JSX, useState } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { ChevronsUpDown, Keyboard, LayoutDashboard, Settings } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { getUserInitials } from "~/src/modules/user/user.utils"

import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger } from "~/src/presentation/components/shadcn/dropdown-menu"
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "~/src/presentation/components/shadcn/sidebar"

import { SignOutMenuItem } from "~/src/presentation/components/custom/admin/sign-out-menu-item"
import { KeyboardShortcutsDialog } from "~/src/presentation/components/custom/keyboard-shortcuts/keyboard-shortcuts-dialog"

import { ROUTES } from "~/src/routes"

export const UserWidget = (): JSX.Element | undefined => {
  const session = useSuspenseQuery(getCurrentSessionQuery).data
  const router = useRouter()
  const t = useTranslations()
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false)

  if (session) {
    const { email } = session.user
    const name = session.user.name.length === 0 ? email : session.user.name

    const handleOpenSettings = () => {
      void router.navigate({ to: ROUTES.ADMIN.SETTINGS })
    }

    const handleOpenWorkspace = () => {
      void router.navigate({ to: ROUTES.APP.INDEX })
    }

    return (
      <>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenuTrigger>
              <SidebarMenuButton
                className="h-11 gap-2.5 rounded-md px-2 data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
                size="lg"
              >
                <span
                  aria-hidden
                  className="flex aspect-square size-7 shrink-0 items-center justify-center rounded-full bg-muted text-label font-semibold text-foreground"
                >
                  {getUserInitials(name)}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5 text-left leading-none">
                  <span className="truncate text-body-sm font-medium text-foreground">{name}</span>
                  <span className="truncate text-spec text-muted-foreground">{email}</span>
                </span>
                <ChevronsUpDown aria-hidden className="ml-auto size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              </SidebarMenuButton>
              <DropdownMenu className="min-w-56" offset={4} placement="top start">
                <DropdownMenuItem onAction={handleOpenSettings}>
                  <Settings className="size-4" />
                  {t("pages.admin.components.userWidget.settings")}
                </DropdownMenuItem>
                <DropdownMenuItem onAction={handleOpenWorkspace}>
                  <LayoutDashboard className="size-4" />
                  {t("pages.admin.components.userWidget.workspace")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onAction={() => {
                    setIsShortcutsOpen(true)
                  }}
                >
                  <Keyboard className="size-4" />
                  {t("components.custom.keyboard-shortcuts.title")}
                </DropdownMenuItem>
                <SignOutMenuItem />
              </DropdownMenu>
            </DropdownMenuTrigger>
          </SidebarMenuItem>
        </SidebarMenu>
        <KeyboardShortcutsDialog isOpen={isShortcutsOpen} onOpenChange={setIsShortcutsOpen} />
      </>
    )
  }
}
