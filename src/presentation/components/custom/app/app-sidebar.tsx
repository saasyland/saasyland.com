import { type JSX, useState } from "react"

import { Link, getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, useSidebar } from "~/src/presentation/components/shadcn/sidebar"

import { AppSidebarNavigation } from "~/src/presentation/components/custom/app/app-sidebar-navigation"
import { AppSidebarResources } from "~/src/presentation/components/custom/app/app-sidebar-resources"
import { SignOutButton } from "~/src/presentation/components/custom/app/sign-out-button"
import { KeyboardShortcutsDialog } from "~/src/presentation/components/custom/keyboard-shortcuts/keyboard-shortcuts-dialog"
import { LocaleSelect } from "~/src/presentation/components/custom/locale/locale-select"
import { Wordmark } from "~/src/presentation/components/custom/navigation/wordmark"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.APP.INDEX)

export const AppSidebar = (): JSX.Element => {
  const t = useTranslations()
  const { user } = route.useRouteContext().session
  const { setOpenMobile } = useSidebar()
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false)
  const name = user.name.length === 0 ? user.email : user.name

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
