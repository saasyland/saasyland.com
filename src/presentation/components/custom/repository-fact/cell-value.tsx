import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import type { Cell } from "~/src/lib/docs/repository-tables"

import { CellCode } from "~/src/presentation/components/custom/repository-fact/cell-code"
import { CellValueLabel } from "~/src/presentation/components/custom/repository-fact/cell-value-label"

export const CellValue = ({ value }: { readonly value: Cell }): JSX.Element => {
  const format = useFormatter()

  if (typeof value === "object" && "label" in value) {
    return <CellValueLabel {...value} />
  }

  if (typeof value === "object" && "text" in value) {
    return <span className="whitespace-pre-line">{value.text}</span>
  }

  if (typeof value === "number") {
    return <span className="whitespace-nowrap">{format.number(value)}</span>
  }

  if (typeof value === "string") {
    return <CellCode value={value} />
  }

  return <>{format.list(value.map((item) => <CellCode key={item} value={item} />))}</>
}
