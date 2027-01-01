import { type JSX, useState } from "react"

import { Link } from "@tanstack/react-router"

import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, useSidebar } from "~/src/presentation/components/shadcn/sidebar"

import { AppSidebarAccount } from "~/src/presentation/components/custom/app/app-sidebar-account"
import { AppSidebarNavigation } from "~/src/presentation/components/custom/app/app-sidebar-navigation"
import { AppSidebarResources } from "~/src/presentation/components/custom/app/app-sidebar-resources"
import { KeyboardShortcutsDialog } from "~/src/presentation/components/custom/keyboard-shortcuts/keyboard-shortcuts-dialog"
import { LocaleSelect } from "~/src/presentation/components/custom/locale/locale-select"
import { Wordmark } from "~/src/presentation/components/custom/navigation/wordmark"

import { ROUTES } from "~/src/routes"

export const AppSidebar = (): JSX.Element => {
  const { setOpenMobile } = useSidebar()
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false)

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
          <AppSidebarNavigation />
          <AppSidebarResources
            onOpenShortcuts={() => {
              setIsShortcutsOpen(true)
            }}
          />
        </SidebarContent>
        <SidebarFooter className="gap-3 border-t border-sidebar-border p-3">
          <LocaleSelect />
          <AppSidebarAccount />
        </SidebarFooter>
      </Sidebar>
      <KeyboardShortcutsDialog isOpen={isShortcutsOpen} onOpenChange={setIsShortcutsOpen} />
    </>
  )
}
