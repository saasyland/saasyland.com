import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function PaletteHint({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("flex items-center gap-1.5", className)} {...props} />
}
