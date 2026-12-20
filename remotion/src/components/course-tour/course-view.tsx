import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"

export function CourseView({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("absolute top-0 left-0 h-135 w-240 origin-top-left scale-[calc(5/3)] overflow-hidden", className)} {...props} />
}
