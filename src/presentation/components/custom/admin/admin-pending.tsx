import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"

import { deLocalizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { WORKSPACE_SCROLL_RESTORATION_ID } from "~/src/modules/_core/constants/element-ids"

import { usePendingRoute } from "~/src/hooks/use-pending-route"

import { ADMIN_NAVIGATION } from "~/src/data/navigation"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AdminBreadcrumbsDivider } from "~/src/presentation/components/custom/admin/admin-breadcrumbs-divider"
import { AdminSidebarPending } from "~/src/presentation/components/custom/admin/admin-sidebar-pending"
import { IconPending } from "~/src/presentation/components/custom/admin/icon-pending"
import { Background } from "~/src/presentation/components/custom/background"
import { WORKSPACE_CONTENT_CLASS, WORKSPACE_SCROLLER_CLASS } from "~/src/presentation/components/custom/workspace-styles"

import { ROUTES } from "~/src/routes"

const ADMIN_SIDEBAR_URLS = new Set<string>(ADMIN_NAVIGATION.flatMap((group) => group.items.map((item) => item.to)))

export const AdminPending = (): JSX.Element => {
  const pathname = useLocation({ select: (location) => deLocalizePathname(location.pathname) })
  const Page = usePendingRoute("/admin")?.options.pendingComponent
  const [, section = "", action = ""] = pathname.split("/").filter(Boolean)
  const hasSection = ADMIN_SIDEBAR_URLS.has(section.length > 0 ? `${ROUTES.ADMIN.INDEX}/${section}` : ROUTES.ADMIN.INDEX)

  return (
    <div className="flex h-svh w-full overflow-hidden">
      <AdminSidebarPending />
      <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-background">
        <Background className="z-[-1]" />
        <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/80 px-3 backdrop-blur-xl md:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <div className="-ml-1 flex size-7 shrink-0 items-center justify-center">
              <IconPending />
            </div>
            <span aria-hidden className="hidden h-4 w-px bg-border sm:block" />
            <div className="hidden min-w-0 items-center gap-1.5 text-body-sm sm:flex">
              <Skeleton className="h-lh w-10 scale-y-70" />
              {hasSection && (
                <>
                  <AdminBreadcrumbsDivider />
                  <Skeleton className="h-lh w-20 scale-y-70" />
                </>
              )}
              {hasSection && action.length > 0 && (
                <>
                  <AdminBreadcrumbsDivider />
                  <Skeleton className="h-lh w-16 scale-y-70" />
                </>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Skeleton className="h-8 w-8 rounded-md lg:w-60" />
          </div>
        </div>
        <div className={WORKSPACE_SCROLLER_CLASS} data-page-scroller data-scroll-restoration-id={WORKSPACE_SCROLL_RESTORATION_ID}>
          <div className={WORKSPACE_CONTENT_CLASS}>{Page && <Page />}</div>
        </div>
      </div>
    </div>
  )
}
