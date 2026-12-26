import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const Background = ({ className, ...props }: ComponentProps<"div">): JSX.Element => (
  <div
    aria-hidden
    className={cn(
      "field-taper pointer-events-none fixed inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[56px_56px] opacity-70",
      className,
    )}
    {...props}
  />
)
