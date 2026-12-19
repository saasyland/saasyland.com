import type { JSX } from "react"

import type { Cell } from "~/src/lib/repository-tables"

import { CellValue } from "~/src/presentation/components/custom/repository-fact/cell-value"

export const RepositoryTableBody = ({ rows }: { readonly rows: readonly (readonly Cell[])[] }): JSX.Element => (
  <tbody>
    {rows.map((row) => (
      <tr key={JSON.stringify(row)}>
        {Object.entries(row).map(([position, value]) => (
          <td key={position}>
            <CellValue value={value} />
          </td>
        ))}
      </tr>
    ))}
  </tbody>
)
