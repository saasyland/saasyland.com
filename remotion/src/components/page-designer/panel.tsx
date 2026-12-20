import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function Panel({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("overflow-hidden border border-hairline bg-card", className)} {...props} />
}
