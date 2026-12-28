import { CSV } from "~/src/modules/_core/constants/csv"

const cellOf = (value: string): string => {
  const inert = CSV.FORMULA_START.test(value) ? `'${value}` : value

  if (CSV.NEEDS_QUOTES.test(inert)) {
    return `"${inert.replaceAll(CSV.QUOTE, '""')}"`
  }

  return inert
}

export const csvOf = (rows: readonly (readonly string[])[]): string =>
  `${CSV.BYTE_ORDER_MARK}${rows.map((row) => row.map((value) => cellOf(value)).join(",")).join(CSV.LINE_BREAK)}${CSV.LINE_BREAK}`
