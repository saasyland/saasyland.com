import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const FeatureSourceIcon = ({ className, ...props }: ComponentProps<"span">): JSX.Element => (
  <span aria-hidden className={cn("flex h-lh shrink-0 items-center", className)} {...props} />
)
