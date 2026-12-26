import type { ComponentProps, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { SECTION_CLASSES } from "~/src/presentation/styles/classes/page"

interface ProductSectionProps extends ComponentProps<"section"> {
  readonly title: string
}

export const ProductSection = ({ children, className, title, ...props }: ProductSectionProps): JSX.Element => (
  <section className={cn("relative border-t border-border", className)} {...props}>
    <div className={SECTION_CLASSES.CONTAINER}>
      <h2 className="max-w-[22ch] text-headline-peak text-balance text-foreground">{title}</h2>
      {children}
    </div>
  </section>
)
