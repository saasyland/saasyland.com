import { describe, expect, it } from "vite-plus/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { foundRow } from "~/src/modules/_core/utils/rows"

describe(foundRow, () => {
  it("gives the one row a query found", () => {
    const row = { id: "course" }

    expect(foundRow([row])).toBe(row)
  })

  it("answers NOT_FOUND when the query found no row", () => {
    expect(() => foundRow([])).toThrow(ERROR_CODES.NOT_FOUND.code)
  })
})
