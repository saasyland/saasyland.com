import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function GridCells({ children, className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("grid h-15 items-center gap-4 border-b px-4", className)} {...props}>
      <span className="size-4 rounded-sm border border-input" />
      {children}
    </div>
  )
}
