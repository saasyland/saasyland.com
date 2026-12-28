import type { PAGINATION } from "~/src/modules/_core/constants/pagination"

export interface Pagination {
  pageSize: (typeof PAGINATION.PAGE_SIZES)[number]
}
