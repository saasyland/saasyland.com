import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function Label({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("font-mono text-[11px] tracking-[0.09em] text-muted-foreground uppercase", className)} {...props} />
}
