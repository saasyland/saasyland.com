import type { JSX } from "react"

import { TERMINAL_LINE_KIND, type TerminalLine } from "~/src/data/landing"

export const TerminalRow = ({ kind, text }: TerminalLine): JSX.Element => {
  if (kind === TERMINAL_LINE_KIND.COMMAND) {
    return (
      <div className="whitespace-pre">
        <span className="text-muted-foreground/50 select-none">$ </span>
        <span className="text-foreground">{text}</span>
      </div>
    )
  }

  if (kind === TERMINAL_LINE_KIND.PASS) {
    return (
      <div className="whitespace-pre">
        <span className="text-ring select-none">{"✓ "}</span>
        <span className="text-foreground">{text}</span>
      </div>
    )
  }

  if (kind === TERMINAL_LINE_KIND.BLANK) {
    return <div className="whitespace-pre"> </div>
  }

  return <div className="whitespace-pre text-muted-foreground">{text}</div>
}
