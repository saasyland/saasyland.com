import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"
import { Label } from "./label"

export function BackLink({ children, className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("flex items-center gap-2", className)} {...props}>
      <svg
        aria-hidden
        className="size-3 fill-none stroke-muted-foreground"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        viewBox="0 0 24 24"
      >
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
      <Label>{children}</Label>
    </div>
  )
}
