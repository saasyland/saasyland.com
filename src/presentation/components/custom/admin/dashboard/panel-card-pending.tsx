import type { JSX } from "react"

import { Card, CardAction, CardContent, CardDescription, CardHeader } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const DASHBOARD_LIST_CLASS =
  "flex flex-col divide-y divide-border empty:hidden [&>li]:flex [&>li]:min-w-0 [&>li]:gap-3 [&>li]:py-3 [&>li]:first:pt-0 [&>li]:last:pb-0"

interface PanelCardPendingProps {
  readonly hasAction?: boolean
  readonly rows: number
}

export const PanelHeaderPending = ({ hasAction = true }: { readonly hasAction?: boolean }): JSX.Element => (
  <CardHeader>
    <Skeleton className="h-lh w-40 scale-y-70 text-base" />
    <CardDescription className="flex flex-col">
      <Skeleton className="h-lh w-full max-w-96 scale-y-70" />
      <Skeleton className="h-lh w-2/3 scale-y-70" />
    </CardDescription>
    {hasAction && (
      <CardAction>
        <Skeleton className="h-7 w-18 rounded-md" />
      </CardAction>
    )}
  </CardHeader>
)

export const PanelCardPending = ({ hasAction = true, rows }: PanelCardPendingProps): JSX.Element => (
  <Card>
    <PanelHeaderPending hasAction={hasAction} />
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
