import type { JSX } from "react"

import { Outlet, createFileRoute } from "@tanstack/react-router"

import { requireAdmin } from "~/src/integrations/better-auth/auth.routes"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"

import { useWorkspacePreload } from "~/src/hooks/site/use-workspace-preload"

import { SidebarInset, SidebarProvider, SidebarTrigger } from "~/src/presentation/components/shadcn/sidebar"

import { AdminBreadcrumbs } from "~/src/presentation/components/custom/admin/admin-breadcrumbs"
import { AdminCommandPalette } from "~/src/presentation/components/custom/admin/admin-command-palette"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminSidebar } from "~/src/presentation/components/custom/admin/admin-sidebar"
import { KeyboardShortcutsListener } from "~/src/presentation/components/custom/keyboard-shortcuts/keyboard-shortcuts-listener"
import { Background } from "~/src/presentation/components/custom/page/background"
import { WithdrawalLink } from "~/src/presentation/components/custom/withdrawal/withdrawal-link"

import { WORKSPACE_CONTENT_CLASS, WORKSPACE_SCROLLER_CLASS } from "~/src/presentation/styles/classes/page"

import { ROUTES } from "~/src/routes"

const AdminLayout = (): JSX.Element => {
  useWorkspacePreload(ROUTES.ADMIN.INDEX)

  return (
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
        <div className={WORKSPACE_SCROLLER_CLASS} data-page-scroller data-scroll-restoration-id={ELEMENT_IDS.WORKSPACE_SCROLL_RESTORATION}>
          <div className={WORKSPACE_CONTENT_CLASS}>
            <Outlet />
          </div>
          <WithdrawalLink className="mt-auto w-full max-w-7xl pt-10" />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}

export const Route = createFileRoute("/admin")({
  validateSearch: authZodSchemas.authSearch.extend({ tables: searchParamsZodSchemas.tables() }),
  beforeLoad: async (options) => ({ ...(await requireAdmin(options)), tables: options.search.tables }),
  component: AdminLayout,
  pendingComponent: AdminPending,
  staticData: {
    sharedNamespaces: [
      NAMESPACES.AUTH.ERRORS,
      NAMESPACES.AUTH.FORM,
      NAMESPACES.AUTH.SECURITY,
      NAMESPACES.AUTH.SESSION,
      NAMESPACES.AUTH.VALIDATIONS,
      NAMESPACES.BUSINESS_PROFILE.VALIDATIONS,
      ...I18N.SIGNED_IN_NAMESPACES,
      NAMESPACES.COUNTRIES,
      NAMESPACES.LOCALES,
      NAMESPACES.PAGES.ADMIN.INDEX,
      NAMESPACES.PAGES.ADMIN.SIDEBAR,
      NAMESPACES.PAGES.ADMIN.USERS.AUDIT_LOG,
      NAMESPACES.TIMEZONES,
    ],
  },
})
