import type { JSX } from "react"

import { cn } from "~/src/lib/cn"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const OpenSourceLinkPending = ({ className }: { readonly className?: string }): JSX.Element => (
  <Skeleton className={cn("h-8 w-64 max-w-full rounded-md", className)} />
)
