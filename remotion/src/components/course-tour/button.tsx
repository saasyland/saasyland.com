import type { ComponentProps } from "react"

import { cn } from "../../lib/cn"
import { outlineAt } from "../../lib/course-tour"

const PRESSED = 0.03

interface ButtonProps extends ComponentProps<"div"> {
  readonly focus?: number
  readonly press?: number
}

export function Button({ className, focus = 0, press = 0, ...props }: Readonly<ButtonProps>) {
  return (
    <div
      className={cn(
        "flex h-11 w-fit items-center gap-2.5 self-start rounded-card bg-foreground px-5 text-[15px] font-semibold text-background outline-2 outline-offset-3",
        className,
      )}
      style={{ outlineColor: outlineAt(focus), scale: String(1 - press * PRESSED) }}
      {...props}
    />
  )
}
