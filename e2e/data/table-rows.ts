import { PAGINATION } from "~/src/modules/_core/constants/pagination"

const OLD_YEAR = 2024

export const TABLE_ROW_SEARCH = "table-row"

export const TABLE_ROWS = Array.from({ length: PAGINATION.PAGE_SIZE.PREVIEW + 1 }, (_, index) => ({
  date: Date.UTC(OLD_YEAR, index),
  email: `${TABLE_ROW_SEARCH}-${index + 1}@example.test`,
  name: `Example ${TABLE_ROW_SEARCH} ${index + 1}`,
  slug: `${TABLE_ROW_SEARCH}-${index + 1}`,
}))
