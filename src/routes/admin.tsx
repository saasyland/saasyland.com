import type { JSX } from "react"

import { Outlet, createFileRoute } from "@tanstack/react-router"

import { SessionTimeZoneProvider } from "~/src/providers/session-time-zone-provider"

import { requireAdmin } from "~/src/integrations/better-auth/auth.routes"
import { SIGNED_IN_NAMESPACES, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { WORKSPACE_SCROLL_RESTORATION_ID } from "~/src/modules/_core/constants/element-ids"

import { useWorkspacePreload } from "~/src/hooks/use-workspace-preload"

import { SidebarInset, SidebarProvider, SidebarTrigger } from "~/src/presentation/components/shadcn/sidebar"

import { AdminBreadcrumbs } from "~/src/presentation/components/custom/admin/admin-breadcrumbs"
import { AdminCommandPalette } from "~/src/presentation/components/custom/admin/admin-command-palette"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminSidebar } from "~/src/presentation/components/custom/admin/admin-sidebar"
import { Background } from "~/src/presentation/components/custom/background"
import { KeyboardShortcutsListener } from "~/src/presentation/components/custom/keyboard-shortcuts/keyboard-shortcuts-listener"
import { WithdrawalLink } from "~/src/presentation/components/custom/withdrawal/withdrawal-link"
import { WORKSPACE_CONTENT_CLASS, WORKSPACE_SCROLLER_CLASS } from "~/src/presentation/components/custom/workspace-styles"

import { ROUTES } from "~/src/routes"

const AdminLayout = (): JSX.Element => {
  useWorkspacePreload(ROUTES.ADMIN.INDEX)

  return (
    <SessionTimeZoneProvider>
      <SidebarProvider className="h-svh overflow-hidden">
        <AdminSidebar />

        <SidebarInset className="relative min-h-0 overflow-hidden">
          <Background className="z-[-1]" />
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/80 px-3 backdrop-blur-xl md:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <SidebarTrigger className="-ml-1 text-muted-foreground" />
              <span aria-hidden className="hidden h-4 w-px bg-border sm:block" />
              <AdminBreadcrumbs />
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <AdminCommandPalette />
              <KeyboardShortcutsListener />
            </div>
          </header>
          <div className={WORKSPACE_SCROLLER_CLASS} data-page-scroller data-scroll-restoration-id={WORKSPACE_SCROLL_RESTORATION_ID}>
            <div className={WORKSPACE_CONTENT_CLASS}>
              <Outlet />
            </div>
            <WithdrawalLink className="mt-auto w-full max-w-7xl pt-10" />
          </div>
        </SidebarInset>
      </SidebarProvider>
    </SessionTimeZoneProvider>
  )
}

const NAMESPACES = [
  "auth.errors",
  "auth.form",
  "auth.security",
  "auth.session",
  "auth.validations",
  "business-profile.validations",
  ...SIGNED_IN_NAMESPACES,
  "countries",
  "dates",
  "locales",
  "pages.admin",
  "pages.admin.sidebar",
  "pages.admin.users.audit-log",
  "timezones",
] as const

export const Route = createFileRoute("/admin")({
  beforeLoad: requireAdmin,
  component: AdminLayout,
  loader: ({ context }) => preloadNamespaces({ locale: getCurrentLocale(), namespaces: NAMESPACES, queryClient: context.queryClient }),
  pendingComponent: AdminPending,
  staticData: { namespaces: NAMESPACES },
})
