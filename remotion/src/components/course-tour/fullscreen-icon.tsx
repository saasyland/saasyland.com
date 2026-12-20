import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function FullscreenIcon({ className, ...props }: Readonly<ComponentProps<"svg">>) {
  return (
    <svg
      aria-hidden
      className={cn("fill-none stroke-foreground", className)}
      strokeLinecap="round"
      strokeWidth={2}
      viewBox="0 0 24 24"
      {...props}
    >
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </svg>
  )
}
