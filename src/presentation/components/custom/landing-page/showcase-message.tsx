import type { JSX, PropsWithChildren } from "react"

export const ShowcaseMessage = ({ children }: PropsWithChildren): JSX.Element => (
  <p className="text-body text-pretty text-muted-foreground">{children}</p>
)
