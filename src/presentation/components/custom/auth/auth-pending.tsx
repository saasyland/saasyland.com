import type { JSX } from "react"

import { usePendingRoute } from "~/src/hooks/use-pending-route"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { Wordmark } from "~/src/presentation/components/custom/wordmark"

export const AUTH_ASSURANCES = ["coverage", "pricing", "ownership"] as const

export const AuthPending = (): JSX.Element => {
  const Page = usePendingRoute("/auth")?.options.pendingComponent

  return (
    <div className="dark grid min-h-svh grid-cols-[minmax(0,var(--form-width))] grid-rows-[auto_1fr] justify-center bg-background px-(--gutter) text-foreground [--form-width:--spacing(105)] [--gutter:--spacing(6)] md:[--gutter:--spacing(10)] lg:grid-cols-2 lg:px-0">
      <div className="relative z-10 col-span-full row-start-1 flex h-header-bar items-center justify-between gap-6 lg:grid lg:grid-cols-subgrid lg:px-(--gutter)">
        <div className="flex h-11 items-center justify-self-start">
          <Wordmark />
        </div>
        <div className="flex h-11 items-center gap-2 justify-self-end text-body-sm">
          <Skeleton className="size-4" />
          <Skeleton className="h-lh w-24 scale-y-70" />
        </div>
      </div>

      <div className="relative hidden overflow-hidden border-r border-border px-(--gutter) lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:grid lg:grid-rows-subgrid">
        <div className="field-grid pointer-events-none absolute inset-0" />
        <div className="relative row-start-2 flex flex-col justify-between gap-12 py-12">
          <div className="flex max-w-md flex-col text-display-gate">
            <Skeleton className="h-lh w-2/3 scale-y-75" />
            <Skeleton className="h-lh w-7/10 scale-y-75" />
            <Skeleton className="h-lh w-3/4 scale-y-75" />
          </div>
          <div className="flex flex-col gap-5">
            {AUTH_ASSURANCES.map((assurance) => (
              <div className="flex items-start gap-3" key={assurance}>
                <span className="mt-2 size-1.25 shrink-0 rounded-full bg-border" />
                <Skeleton className="h-lh w-64 scale-y-70 text-spec" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="row-start-2 flex flex-col items-center py-12 lg:col-start-2 lg:px-(--gutter)">
        <div className="flex w-full max-w-(--form-width) flex-col">{Page && <Page />}</div>
      </div>
    </div>
  )
}
