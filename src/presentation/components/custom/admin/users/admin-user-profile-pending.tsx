import type { JSX } from "react"

import { ADMIN_USER_DETAILS } from "~/src/modules/user/user.constants"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { RowActionPending } from "~/src/presentation/components/custom/admin/row-action-pending"
import { UserProfileSectionsPending } from "~/src/presentation/components/custom/admin/users/user-profile-sections-pending"

export const AdminUserProfilePending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col gap-6 pb-6">
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        <Skeleton className="size-12 shrink-0 rounded-full" />
        <div className="min-w-0">
          <Skeleton className="h-lh w-40 scale-y-70 text-title" />
          <Skeleton className="h-lh w-56 max-w-full scale-y-70 text-sm" />
        </div>
      </div>
      <RowActionPending />
    </div>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,24rem)_1fr]">
      <div className="flex min-w-0 flex-col gap-6">
        <Card>
          <CardHeader className="border-b">
            <Skeleton className="h-lh w-20 scale-y-70 text-base leading-snug" />
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-border text-sm">
              {ADMIN_USER_DETAILS.map((detail) => (
                <div className="flex items-center justify-between gap-4 py-2.5" key={detail}>
                  <Skeleton className="h-lh w-28 scale-y-70" />
                  <Skeleton className="h-lh w-20 scale-y-70" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        <UserProfileSectionsPending />
      </div>
      <Card>
        <CardHeader className="border-b">
          <Skeleton className="h-lh w-20 scale-y-70 text-base leading-snug" />
          <Skeleton className="h-lh w-64 max-w-full scale-y-70 text-sm" />
        </CardHeader>
        <CardContent className="px-0">
          <div className="flex items-center gap-3 px-(--card-spacing) py-3">
            <Skeleton className="size-9 shrink-0 rounded-md" />
            <div className="min-w-0">
              <Skeleton className="h-lh w-48 max-w-full scale-y-70 text-sm" />
              <Skeleton className="h-lh w-40 max-w-full scale-y-70 text-spec" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
)
