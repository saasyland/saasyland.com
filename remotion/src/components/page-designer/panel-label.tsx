import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function PanelLabel({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("font-mono text-[12px] tracking-[0.09em] text-muted-foreground uppercase", className)} {...props} />
}
