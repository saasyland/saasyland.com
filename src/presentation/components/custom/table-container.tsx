import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/lib/cn"

export const TableContainer = ({ className, ...props }: ComponentProps<"div">): JSX.Element => (
  <div data-slot="table-container" className={cn("custom-scrollbar relative w-full overflow-x-auto", className)} {...props} />
)
