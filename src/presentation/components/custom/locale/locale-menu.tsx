import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { hidePopoverWhenFocusLeaves } from "~/src/lib/browser/focus"

export const LocaleMenu = ({ className, ...props }: Omit<ComponentProps<"div">, "onBlur">): JSX.Element => (
  <div className={cn("group", className)} onBlur={hidePopoverWhenFocusLeaves} {...props} />
)
