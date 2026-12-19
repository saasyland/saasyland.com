import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/lib/cn"

export const HighlightContent = ({ className, ...props }: ComponentProps<"div">): JSX.Element => (
  <div className={cn("relative z-20", className)} {...props} />
)
