import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function PlayIcon({ className, ...props }: Readonly<ComponentProps<"svg">>) {
  return (
    <svg aria-hidden className={cn("shrink-0 fill-ring", className)} viewBox="0 0 24 24" {...props}>
      <path d="M7 4.5v15a1 1 0 0 0 1.52.85l12-7.5a1 1 0 0 0 0-1.7l-12-7.5A1 1 0 0 0 7 4.5Z" />
    </svg>
  )
}
