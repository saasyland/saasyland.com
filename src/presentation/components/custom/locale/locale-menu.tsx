import type { ComponentProps, FocusEvent, JSX } from "react"

import { cn } from "~/src/lib/cn"

const hideMenuWhenFocusLeaves = ({ currentTarget, relatedTarget }: FocusEvent<HTMLDivElement>): void => {
  const menu = currentTarget.querySelector("[popover]")

  if (menu instanceof HTMLElement && !currentTarget.contains(relatedTarget)) {
    menu.hidePopover()
  }
}

export const LocaleMenu = ({ className, ...props }: Readonly<Omit<ComponentProps<"div">, "onBlur">>): JSX.Element => (
  <div className={cn("group", className)} onBlur={hideMenuWhenFocusLeaves} {...props} />
)
