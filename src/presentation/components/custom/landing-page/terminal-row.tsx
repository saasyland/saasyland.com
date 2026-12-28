import type { JSX } from "react"

import { TERMINAL } from "~/src/modules/_core/constants/terminal"
import type { Terminal } from "~/src/modules/_core/types/terminal"

export const TerminalRow = ({ kind, text }: Terminal["line"]): JSX.Element => {
  if (kind === TERMINAL.LINE_KIND.COMMAND) {
    return (
      <div className="whitespace-pre">
        <span className="text-muted-foreground/50 select-none">$ </span>
        <span className="text-foreground">{text}</span>
      </div>
    )
  }

  if (kind === TERMINAL.LINE_KIND.PASS) {
    return (
      <div className="whitespace-pre">
        <span className="text-ring select-none">{"✓ "}</span>
        <span className="text-foreground">{text}</span>
      </div>
    )
  }

  if (kind === TERMINAL.LINE_KIND.BLANK) {
    return <div className="whitespace-pre"> </div>
  }

  return <div className="whitespace-pre text-muted-foreground">{text}</div>
}
