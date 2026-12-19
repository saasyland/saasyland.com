export const totalOf = <TRow>({ rows, value }: { readonly rows: readonly TRow[]; readonly value: (row: TRow) => number }): number =>
  rows.reduce((total, row) => total + value(row), 0)
