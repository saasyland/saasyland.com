import type { JSX } from "react"

import { WORKSPACE_SCROLL_RESTORATION_ID } from "~/src/modules/_core/constants/element-ids"

import { usePendingRoute } from "~/src/hooks/use-pending-route"

import { APP_NAVIGATION } from "~/src/data/navigation"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AppSidebarPending } from "~/src/presentation/components/custom/app/app-sidebar-pending"
import { Background } from "~/src/presentation/components/custom/background"
import { WORKSPACE_CONTENT_CLASS, WORKSPACE_SCROLLER_CLASS } from "~/src/presentation/components/custom/workspace-styles"

import { ROUTES } from "~/src/routes"

export const APP_PHONE_NAVIGATION = APP_NAVIGATION.filter(({ to }) => to !== ROUTES.APP.SETTINGS.INDEX)

export const AppPending = (): JSX.Element => {
  const Page = usePendingRoute("/app")?.options.pendingComponent

  return (
    <div className="flex h-svh w-full overflow-hidden">
      <AppSidebarPending />
      <div className="relative flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden bg-background">
        <Background className="z-[-1]" />
        <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-background/80 px-3 backdrop-blur-xl md:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <div className="-ml-1 flex size-7 shrink-0 items-center justify-center">
              <Skeleton className="size-4" />
            </div>
            <span aria-hidden className="h-4 w-px bg-border" />
            <Skeleton className="h-lh w-16 scale-y-70 text-body-sm" />
          </div>
          <div className="flex shrink-0 items-center gap-4">
            <div className="flex items-center gap-1 text-body-sm max-sm:hidden">
              <Skeleton className="h-lh w-26 scale-y-70" />
              <Skeleton className="size-4" />
            </div>
            <Skeleton className="h-8 w-8 rounded-md lg:w-64" />
          </div>
        </div>
        <div className={WORKSPACE_SCROLLER_CLASS} data-page-scroller data-scroll-restoration-id={WORKSPACE_SCROLL_RESTORATION_ID}>
          <div className={WORKSPACE_CONTENT_CLASS}>{Page && <Page />}</div>
        </div>
        <div className="grid shrink-0 auto-cols-fr grid-flow-col border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
          {APP_PHONE_NAVIGATION.map((entry) => (
            <div className="flex h-14 flex-col items-center justify-center gap-1 px-1 text-label" key={entry.to}>
              <Skeleton className="size-5" />
              <Skeleton className="h-lh w-12 max-w-full scale-y-70" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
