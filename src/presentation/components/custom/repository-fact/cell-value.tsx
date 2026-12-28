import type { JSX } from "react"

import type { RepositoryFacts } from "~/src/modules/_core/types/repository-facts"

import { useFormat } from "~/src/hooks/intl/use-format"

import { CellCode } from "~/src/presentation/components/custom/repository-fact/cell-code"
import { CellValueLabel } from "~/src/presentation/components/custom/repository-fact/cell-value-label"

export const CellValue = ({ value }: { readonly value: RepositoryFacts["cell"] }): JSX.Element => {
  const format = useFormat()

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
