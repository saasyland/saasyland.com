import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

export const ProductSectionContent = ({ className, ...props }: ComponentProps<"div">): JSX.Element => (
  <div className={cn("mt-12 md:mt-16", className)} {...props} />
)
