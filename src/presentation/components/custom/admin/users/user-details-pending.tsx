import type { JSX } from "react"

import { ADMIN_USER_DETAILS } from "~/src/modules/user/user.constants"

import { Card, CardContent, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const UserDetailsPending = (): JSX.Element => (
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
)
