import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const LocaleMenuTrigger = ({ className, ...props }: Readonly<ComponentProps<"button">>): JSX.Element => (
  <button
    className={cn(
      "cursor-pointer items-center gap-1.5 text-muted-foreground select-none group-has-[:popover-open]:text-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
      className,
    )}
    tabIndex={0}
    type="button"
    {...props}
  />
)
