import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 items-center rounded-sm bg-muted px-1.25 font-sans text-[11px] font-medium text-muted-foreground",
        className,
      )}
      {...props}
    />
  )
}
