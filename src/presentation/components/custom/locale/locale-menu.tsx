import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/lib/cn"
import { hidePopoverWhenFocusLeaves } from "~/src/lib/focus"

export const LocaleMenu = ({ className, ...props }: Readonly<Omit<ComponentProps<"div">, "onBlur">>): JSX.Element => (
  <div className={cn("group", className)} onBlur={hidePopoverWhenFocusLeaves} {...props} />
)
