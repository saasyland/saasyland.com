import type { ComponentProps, JSX, ReactNode } from "react"

import { SECTION_CLASSES } from "~/src/presentation/theme/layout"

import { cn } from "~/src/lib/cn"

interface ProductSectionProps extends Omit<ComponentProps<"section">, "title"> {
  readonly lead?: ReactNode
  readonly title: string
}

export const ProductSection = ({ children, className, lead, title, ...props }: ProductSectionProps): JSX.Element => (
  <section className={cn("relative border-t border-border", className)} {...props}>
    <div className={SECTION_CLASSES.CONTAINER}>
      <h2 className="max-w-[22ch] text-headline-peak text-balance text-foreground">{title}</h2>
      {lead !== undefined && <p className={SECTION_CLASSES.LEAD}>{lead}</p>}
      {children !== undefined && <div className="mt-12 md:mt-16">{children}</div>}
    </div>
  </section>
)
