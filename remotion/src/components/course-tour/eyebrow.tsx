import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function Eyebrow({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 font-mono text-[11px] tracking-[0.09em] text-muted-foreground uppercase [&_svg]:size-3",
        className,
      )}
      {...props}
    />
  )
}
