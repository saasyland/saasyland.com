import type { JSX } from "react"

import { CLI } from "~/src/modules/_core/constants/cli"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CardHeaderPending } from "~/src/presentation/components/custom/app/card-header-pending"
import { CommandLinePending } from "~/src/presentation/components/custom/app/command-line-pending"
import { TextLinesPending } from "~/src/presentation/components/custom/app/text-lines-pending"

export const GetStartedPending = ({ includesKey }: Readonly<{ includesKey: boolean }>): JSX.Element => (
  <Card>
    <CardHeaderPending />
    <CardContent className="flex flex-col gap-4">
      <div className="flex max-w-md flex-col gap-3">
        <Skeleton className="h-lh w-28 scale-y-70 text-spec" />
        <Skeleton className="h-1 w-full rounded-full" />
      </div>
      <div className="divide-y divide-border border-t border-border">
        <div className="flex gap-4 py-4">
          <Skeleton className="size-6 shrink-0 rounded-full" />
          <Skeleton className="h-lh w-40 scale-y-70 text-body-sm" />
        </div>
        {includesKey && (
          <div className="flex gap-4 py-4">
            <Skeleton className="size-6 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <Skeleton className="h-lh w-48 scale-y-70 text-body-sm" />
              <CommandLinePending />
            </div>
          </div>
        )}
        {CLI.SETUP_LINES.map(({ id }) => (
          <div className="flex gap-4 py-4 last:pb-0" key={id}>
            <Skeleton className="size-6 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <Skeleton className="h-lh w-56 max-w-full scale-y-70 text-body-sm" />
              <CommandLinePending />
              <TextLinesPending className="text-body-sm" />
            </div>
          </div>
        ))}
      </div>
    </CardContent>
  </Card>
)
