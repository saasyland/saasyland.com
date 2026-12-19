import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import { cn } from "~/src/lib/cn"

import { InlineCode } from "~/src/presentation/components/custom/inline-code"
import { type CellLabel, CellValueLabel } from "~/src/presentation/components/custom/repository-fact/cell-value-label"
import { type Fact, FactValue } from "~/src/presentation/components/custom/repository-fact/fact-value"

interface CellText {
  readonly text: string
}

export type Cell = CellLabel | CellText | Fact

export type Row = readonly [Cell, ...Cell[]]

const WORD_SEPARATOR = " "

const CellCode = ({ value }: { readonly value: string }): JSX.Element => (
  <InlineCode className={cn({ "whitespace-nowrap": !value.includes(WORD_SEPARATOR) })}>{value}</InlineCode>
)

export const CellValue = ({ value }: { readonly value: Cell }): JSX.Element => {
  const format = useFormatter()

  if (typeof value === "object" && "label" in value) {
    return <CellValueLabel {...value} />
  }

  if (typeof value === "object" && "text" in value) {
    return <span className="whitespace-pre-line">{value.text}</span>
  }

  if (typeof value === "number") {
    return <FactValue value={value} />
  }

  if (typeof value === "string") {
    return <CellCode value={value} />
  }

  return <>{format.list(value.map((item) => <CellCode key={item} value={item} />))}</>
}
