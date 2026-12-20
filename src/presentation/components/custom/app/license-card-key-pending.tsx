import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CommandLinePending } from "~/src/presentation/components/custom/app/command-line-pending"

export const LicenseCardKeyPending = (): JSX.Element => (
  <>
    <CommandLinePending />
    <Skeleton className="h-7 w-28 rounded-md" />
  </>
)
