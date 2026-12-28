import type { JSX } from "react"

import type { RepositoryFacts } from "~/src/modules/_core/types/repository-facts"

import { CellValue } from "~/src/presentation/components/custom/repository-fact/cell-value"

export const RepositoryTableBody = ({ rows }: { readonly rows: readonly (readonly RepositoryFacts["cell"][])[] }): JSX.Element => (
  <tbody>
    {Object.entries(rows).map(([rowPosition, row]) => (
      <tr key={rowPosition}>
        {Object.entries(row).map(([cellPosition, value]) => (
          <td key={cellPosition}>
            <CellValue value={value} />
          </td>
        ))}
      </tr>
    ))}
  </tbody>
)
