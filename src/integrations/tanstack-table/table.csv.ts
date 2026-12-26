import {
  BYTE_ORDER_MARK,
  CSV_FORMULA_START,
  CSV_LINE_BREAK,
  CSV_NEEDS_QUOTES,
  CSV_QUOTE,
} from "~/src/integrations/tanstack-table/table.constants"

const cellOf = (value: string): string => {
  const inert = CSV_FORMULA_START.test(value) ? `'${value}` : value

  if (CSV_NEEDS_QUOTES.test(inert)) {
    return `"${inert.replaceAll(CSV_QUOTE, '""')}"`
  }

  return inert
}

export const csvOf = (rows: readonly (readonly string[])[]): string =>
  `${BYTE_ORDER_MARK}${rows.map((row) => row.map((value) => cellOf(value)).join(",")).join(CSV_LINE_BREAK)}${CSV_LINE_BREAK}`
