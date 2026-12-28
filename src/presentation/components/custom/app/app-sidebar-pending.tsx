import type { JSX } from "react"

import { APP_NAVIGATION } from "~/src/modules/_core/constants/app-navigation"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AppSidebarLinkPending } from "~/src/presentation/components/custom/app/app-sidebar-link-pending"
import { Wordmark } from "~/src/presentation/components/custom/navigation/wordmark"

export const AppSidebarPending = (): JSX.Element => (
  <div className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
    <div className="flex h-14 shrink-0 flex-col justify-center border-b border-sidebar-border px-3">
      <div className="flex h-9 items-center px-2">
        <Wordmark />
      </div>
    </div>
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-hidden px-2 pt-4">
      <div className="flex flex-col gap-1">
        {APP_NAVIGATION.PAGES.map((item) => (
          <AppSidebarLinkPending key={item.to} />
        ))}
      </div>
      <div className="flex flex-col">
        <div className="mb-1.5 px-2 text-label">
          <Skeleton className="h-lh w-18 scale-y-70" />
        </div>
        <div className="flex flex-col gap-1">
          {APP_NAVIGATION.RESOURCES.map((item) => (
            <AppSidebarLinkPending key={item.to} />
          ))}
          <AppSidebarLinkPending />
        </div>
      </div>
    </div>
    <div className="flex flex-col gap-3 border-t border-sidebar-border p-3">
      <div className="flex h-9 w-full items-center justify-between gap-1.5 rounded-md border border-input py-2 pr-2 pl-2.5 text-body-sm">
        <Skeleton className="h-lh w-16 scale-y-70" />
        <Skeleton className="size-4 shrink-0" />
      </div>
      <div className="flex min-w-0 items-center gap-2.5">
        <Skeleton className="size-8 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Skeleton className="h-lh w-24 scale-y-70 text-body-sm" />
          <Skeleton className="h-lh w-36 max-w-full scale-y-70 text-label" />
        </div>
        <div className="flex size-7 shrink-0 items-center justify-center">
          <Skeleton className="size-4" />
        </div>
      </div>
    </div>
  </div>
)
