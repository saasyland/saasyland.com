import type { JSX, PropsWithChildren, ReactNode } from "react"

import { SECTION_CLASSES } from "~/src/presentation/theme/layout"

import { ProductActions } from "~/src/presentation/components/custom/product-pages/product-actions"
import { ProductSectionLead } from "~/src/presentation/components/custom/product-pages/product-section-lead"

interface ProductCallToActionProps extends PropsWithChildren {
  readonly lead: ReactNode
  readonly title: string
}

export const ProductCallToAction = ({ children, lead, title }: ProductCallToActionProps): JSX.Element => (
  <section className="relative border-t border-border">
    <div className={SECTION_CLASSES.CONTAINER}>
      <h2 className="max-w-[20ch] text-headline-peak text-balance text-foreground">{title}</h2>
      <ProductSectionLead>{lead}</ProductSectionLead>
      <ProductActions>{children}</ProductActions>
    </div>
  </section>
)
