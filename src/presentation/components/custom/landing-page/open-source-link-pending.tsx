import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

export const OpenSourceLinkPending = ({ className, ...props }: ComponentProps<typeof Skeleton>): JSX.Element => (
  <Skeleton className={cn("h-8 w-64 max-w-full rounded-md", className)} {...props} />
)
