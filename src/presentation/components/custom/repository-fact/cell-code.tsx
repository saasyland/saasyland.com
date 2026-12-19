import type { JSX } from "react"

import { cn } from "~/src/lib/cn"

import { InlineCode } from "~/src/presentation/components/custom/inline-code"

const WORD_SEPARATOR = " "

export const CellCode = ({ value }: { readonly value: string }): JSX.Element => (
  <InlineCode className={cn({ "whitespace-nowrap": !value.includes(WORD_SEPARATOR) })}>{value}</InlineCode>
)
