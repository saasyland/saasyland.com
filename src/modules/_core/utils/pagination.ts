import * as zod from "zod"

import {
  DEFAULT_PAGE_SIZE,
  FLAG_FILTERS,
  MAX_PAGE_SIZE,
  MAX_SORTED_COLUMNS,
  SEARCH_MAX_LENGTH,
} from "~/src/modules/_core/constants/pagination"

export const paginationSchema = zod.object({
  pageIndex: zod.int().nonnegative().default(0),
  pageSize: zod.int().positive().max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
})

export const searchTextField = zod.string().trim().max(SEARCH_MAX_LENGTH)

export const choiceOf = <const Choice extends string>(choices: readonly [Choice, ...Choice[]]) => zod.string().pipe(zod.enum(choices))

export const flagFilterField = choiceOf(FLAG_FILTERS)

export const sortingOf = <const Column extends string>(columns: readonly [Column, ...Column[]]) => {
  const sort = zod.object({ desc: zod.boolean(), id: choiceOf(columns) })

  return zod.array(sort).max(MAX_SORTED_COLUMNS).default([])
}
