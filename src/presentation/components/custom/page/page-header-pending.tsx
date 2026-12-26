import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

interface PageHeaderPendingProps extends ComponentProps<"div"> {
  readonly actions?: number
  readonly hasBack?: boolean
  readonly tabs?: number
}

export const PageHeaderPending = ({
  actions = 0,
  children,
  className,
  hasBack = false,
  tabs = 0,
  ...props
}: PageHeaderPendingProps): JSX.Element => (
  <div {...props} className={cn("flex shrink-0 flex-col gap-5 border-b border-border", { "pb-6": tabs === 0 }, className)}>
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-0 grow basis-64 flex-col gap-1">
        {hasBack && <Skeleton className="mb-2 h-lh w-28 scale-y-70 text-body-sm" />}
        <Skeleton className="h-lh w-44 scale-y-70 text-statement" />
        {children ?? <Skeleton className="h-lh w-96 max-w-full scale-y-70 text-body-sm" />}
      </div>
      {actions > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {Array.from({ length: actions }, (_, index) => (
            <Skeleton className="h-9 w-32 rounded-md" key={index} />
          ))}
        </div>
      )}
    </div>
    {tabs > 0 && (
      <div className="flex min-h-8 flex-wrap items-center gap-x-6 gap-y-2 p-0.75">
        {Array.from({ length: tabs }, (_, index) => (
          <Skeleton className="h-lh w-20 shrink-0 scale-y-70 text-sm" key={index} />
        ))}
      </div>
    )}
  </div>
)
