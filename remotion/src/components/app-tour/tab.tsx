import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

interface TabProps extends ComponentProps<"span"> {
  readonly isActive?: boolean
}

export function Tab({ className, isActive = false, ...props }: Readonly<TabProps>) {
  return (
    <span
      className={cn(
        "-mb-px border-b-2 border-transparent px-1 pb-2 text-muted-foreground",
        { "border-foreground font-medium text-foreground": isActive },
        className,
      )}
      {...props}
    />
  )
}
