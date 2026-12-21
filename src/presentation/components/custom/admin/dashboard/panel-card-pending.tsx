import type { ComponentProps, JSX } from "react"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { DASHBOARD_LIST_CLASS } from "~/src/presentation/components/custom/admin/dashboard/dashboard-styles"
import { PanelHeaderPending } from "~/src/presentation/components/custom/admin/dashboard/panel-header-pending"

interface PanelCardPendingProps extends ComponentProps<typeof PanelHeaderPending> {
  readonly rows: number
}

export const PanelCardPending = ({ rows, ...header }: PanelCardPendingProps): JSX.Element => (
  <Card>
    <PanelHeaderPending {...header} />
    <CardContent>
      <ul className={DASHBOARD_LIST_CLASS}>
        {Array.from({ length: rows }, (_, index) => (
          <li className="items-center" key={index}>
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col">
              <Skeleton className="h-lh w-40 max-w-full scale-y-70 text-body-sm" />
              <Skeleton className="h-lh w-28 max-w-full scale-y-70 text-spec" />
            </div>
            <Skeleton className="h-lh w-16 shrink-0 scale-y-70 text-spec" />
          </li>
        ))}
      </ul>
    </CardContent>
  </Card>
)
