import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/lib/cn"

import { SECTION_CLASSES } from "~/src/presentation/components/custom/section-styles"

export const ProductSectionLead = ({ className, ...props }: ComponentProps<"p">): JSX.Element => (
  <p className={cn(SECTION_CLASSES.LEAD, className)} {...props} />
)
