import type { JSX, PropsWithChildren, ReactNode } from "react"

interface LegalSectionProps extends PropsWithChildren {
  readonly title: ReactNode
}

export const LegalSection = ({ children, title }: LegalSectionProps): JSX.Element => (
  <section className="flex flex-col gap-3">
    <h2 className="text-xl font-medium text-foreground">{title}</h2>
    <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">{children}</p>
  </section>
)
