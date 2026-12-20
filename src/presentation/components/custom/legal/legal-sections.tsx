import type { JSX, PropsWithChildren, ReactNode } from "react"

interface LegalSectionsProps extends PropsWithChildren {
  readonly lastUpdated: ReactNode
}

export const LegalSections = ({ children, lastUpdated }: LegalSectionsProps): JSX.Element => (
  <>
    <p className="mt-6 text-spec text-muted-foreground">{lastUpdated}</p>
    <div className="mt-12 flex max-w-3xl flex-col gap-10">{children}</div>
  </>
)
