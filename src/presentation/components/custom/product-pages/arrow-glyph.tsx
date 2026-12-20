import type { JSX } from "react"

import { ArrowRight } from "lucide-react"

export const ArrowGlyph = (): JSX.Element => (
  <ArrowRight
    aria-hidden
    className="size-3.5 text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
    strokeWidth={2}
  />
)
