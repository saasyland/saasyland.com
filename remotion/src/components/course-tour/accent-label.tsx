import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"
import { Label } from "./label"

export function AccentLabel({ children, className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("flex items-center gap-2.25", className)} {...props}>
      <span className="size-1.25 rounded-[1.5px] bg-ring" />
      <Label className="text-ring">{children}</Label>
    </div>
  )
}
