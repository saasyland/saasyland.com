import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"
import { GridCells } from "./grid-cells"

export function GridHeader({ className, ...props }: ComponentProps<typeof GridCells>) {
  return <GridCells className={cn("h-10.25 border-t bg-muted/40", className)} {...props} />
}
