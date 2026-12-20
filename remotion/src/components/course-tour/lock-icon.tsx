import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function LockIcon({ className, ...props }: Readonly<ComponentProps<"svg">>) {
  return (
    <svg
      aria-hidden
      className={cn("shrink-0 fill-none stroke-muted-foreground", className)}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2.25}
      viewBox="0 0 24 24"
      {...props}
    >
      <rect height="11" rx="2" width="18" x="3" y="11" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  )
}
