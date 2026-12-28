import type { JSX } from "react"

import { useAdminNavigation } from "~/src/hooks/admin/use-admin-navigation"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { IconPending } from "~/src/presentation/components/custom/admin/icon-pending"
import { Wordmark } from "~/src/presentation/components/custom/navigation/wordmark"

export const AdminSidebarPending = (): JSX.Element => {
  const navigation = useAdminNavigation()

  return (
    <div className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
      <div className="flex h-14 shrink-0 flex-col justify-center border-b border-sidebar-border px-3">
        <div className="flex h-9 items-center px-2">
          <Wordmark />
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-hidden px-2 pt-4">
        {navigation.map((group) => (
          <div className="flex flex-col" key={group.key}>
            <div className="mb-1.5 px-2 text-label">
              <Skeleton className="h-lh w-20 scale-y-70" />
            </div>
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <div className="flex h-8 items-center gap-2.5 px-2 text-body-sm" key={item.to}>
                  <IconPending />
                  <Skeleton className="h-lh w-24 scale-y-70" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-col border-t border-sidebar-border p-2">
        <div className="flex h-11 items-center gap-2.5 px-2">
          <Skeleton className="size-7 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-col gap-0.5 leading-none">
            <Skeleton className="h-lh w-20 scale-y-70 text-body-sm" />
            <Skeleton className="h-lh w-40 scale-y-70 text-spec" />
          </div>
          <Skeleton className="ml-auto size-4 shrink-0" />
        </div>
      </div>
    </div>
  )
}
