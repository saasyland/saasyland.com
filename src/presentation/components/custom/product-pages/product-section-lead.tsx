import type { ComponentProps, JSX } from "react"

import { SECTION_CLASSES } from "~/src/presentation/theme/layout"

import { cn } from "~/src/lib/cn"

export const ProductSectionLead = ({ className, ...props }: ComponentProps<"p">): JSX.Element => (
  <p className={cn(SECTION_CLASSES.LEAD, className)} {...props} />
)
