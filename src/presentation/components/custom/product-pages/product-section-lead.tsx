import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { SECTION_CLASSES } from "~/src/presentation/styles/classes/page"

export const ProductSectionLead = ({ className, ...props }: ComponentProps<"p">): JSX.Element => (
  <p className={cn(SECTION_CLASSES.LEAD, className)} {...props} />
)
