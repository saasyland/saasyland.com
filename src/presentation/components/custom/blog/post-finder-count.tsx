import type { JSX, PropsWithChildren } from "react"

export const PostFinderCount = ({ children }: PropsWithChildren): JSX.Element => (
  <span aria-hidden className="text-spec text-muted-foreground tabular-nums">
    {children}
  </span>
)
