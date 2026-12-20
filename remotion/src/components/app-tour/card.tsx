import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("overflow-hidden rounded-card border bg-card", className)} {...props} />
}
