import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function Button({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "flex h-11 w-fit items-center gap-2.5 rounded-card bg-foreground px-5 text-[15px] font-semibold text-background [&_svg]:size-3",
        className,
      )}
      {...props}
    />
  )
}
