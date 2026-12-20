import { ChevronsUpDown } from "lucide-react"
import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

interface HeaderCellProps extends ComponentProps<"span"> {
  readonly isSortable?: boolean
}

export function HeaderCell({ children, className, isSortable = false, ...props }: Readonly<HeaderCellProps>) {
  return (
    <span className={cn("flex items-center gap-1.5 text-body-sm font-medium whitespace-nowrap text-foreground", className)} {...props}>
      {children}
      {isSortable && <ChevronsUpDown className="size-3.5 text-muted-foreground" />}
    </span>
  )
}
