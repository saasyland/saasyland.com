import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function PauseIcon({ className, ...props }: Readonly<ComponentProps<"svg">>) {
  return (
    <svg aria-hidden className={cn("fill-foreground", className)} viewBox="0 0 24 24" {...props}>
      <rect height="16" rx="1.5" width="4.5" x="5.5" y="4" />
      <rect height="16" rx="1.5" width="4.5" x="14" y="4" />
    </svg>
  )
}
