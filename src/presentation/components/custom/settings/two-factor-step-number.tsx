import type { JSX, PropsWithChildren } from "react"

export const TwoFactorStepNumber = ({ children }: PropsWithChildren): JSX.Element => (
  <span
    aria-hidden
    className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border text-label text-muted-foreground tabular-nums"
  >
    {children}
  </span>
)
