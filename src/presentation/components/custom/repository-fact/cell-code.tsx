import type { JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { InlineCode } from "~/src/presentation/components/custom/mdx/inline-code"

const WORD_SEPARATOR = " "

export const CellCode = ({ value }: { readonly value: string }): JSX.Element => (
  <InlineCode className={cn({ "whitespace-nowrap": !value.includes(WORD_SEPARATOR) })}>{value}</InlineCode>
)
