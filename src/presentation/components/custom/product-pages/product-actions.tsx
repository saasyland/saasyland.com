import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const ProductActions = ({ className, ...props }: ComponentProps<"div">): JSX.Element => (
  <div className={cn("mt-9 flex flex-wrap items-center gap-x-3 gap-y-4", className)} {...props} />
)
