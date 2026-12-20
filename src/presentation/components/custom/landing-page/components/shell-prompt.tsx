import type { JSX } from "react"

export const ShellPrompt = (): JSX.Element => (
  <span aria-hidden className="mr-2 text-muted-foreground/50 select-none">
    $
  </span>
)
