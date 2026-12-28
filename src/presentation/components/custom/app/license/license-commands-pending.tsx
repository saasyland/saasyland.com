import type { JSX } from "react"

import { CLI } from "~/src/modules/_core/constants/cli"

import { Card, CardContent, CardFooter } from "~/src/presentation/components/shadcn/card"
import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CardHeaderPending } from "~/src/presentation/components/custom/app/card-header-pending"
import { CommandLinePending } from "~/src/presentation/components/custom/app/command-line-pending"

export const LicenseCommandsPending = (): JSX.Element => (
  <Card>
    <CardHeaderPending />
    <CardContent className="grid gap-4 md:grid-cols-2">
      {CLI.REFERENCE_LINES.map(({ id }) => (
        <div className="flex flex-col gap-1.5" key={id}>
          <CommandLinePending />
          <Skeleton className="h-lh w-2/3 scale-y-70 text-sm" />
        </div>
      ))}
    </CardContent>
    <CardFooter>
      <Skeleton className="h-lh w-3/4 scale-y-70 text-spec leading-relaxed" />
    </CardFooter>
  </Card>
)
