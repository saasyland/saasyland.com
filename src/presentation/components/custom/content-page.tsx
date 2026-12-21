import type { JSX, PropsWithChildren, ReactNode } from "react"

import { SECTION_CLASSES } from "~/src/presentation/components/custom/section-styles"

interface ContentPageProps extends PropsWithChildren {
  readonly lead: ReactNode
  readonly title: ReactNode
}

export const ContentPage = ({ children, lead, title }: ContentPageProps): JSX.Element => (
  <section className="relative">
    <div className={SECTION_CLASSES.CONTAINER}>
      <h1 className="max-w-[20ch] text-headline-peak text-balance text-foreground">{title}</h1>
      <p className={SECTION_CLASSES.LEAD}>{lead}</p>
      {children}
    </div>
  </section>
)
