import type { JSX } from "react"

import { type Cell, CellValue } from "~/src/presentation/components/custom/repository-fact/cell-value"

export const RepositoryTableBody = ({
  columns,
  rows,
}: {
  readonly columns: readonly string[]
  readonly rows: readonly (readonly Cell[])[]
}): JSX.Element => (
  <tbody>
    {rows.map((row) => (
      <tr key={JSON.stringify(row)}>
        {row.map((value, index) => (
          <td key={columns[index]}>
            <CellValue value={value} />
          </td>
        ))}
      </tr>
    ))}
  </tbody>
)
