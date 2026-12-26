import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const AdminBreadcrumbsDivider = ({ className, ...props }: Omit<ComponentProps<"span">, "children">): JSX.Element => (
  <span aria-hidden className={cn("text-muted-foreground/40 select-none", className)} {...props}>
    /
  </span>
)
