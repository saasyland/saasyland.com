import * as zod from "zod"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

const pagination = zod.object({
  pageIndex: zod.int().nonnegative().default(0),
  pageSize: zod.int().positive().max(PAGINATION.PAGE_SIZE.MAX).default(PAGINATION.PAGE_SIZE.DEFAULT),
})

const searchText = zod.string().trim().max(PAGINATION.SEARCH_MAX_LENGTH)

const gridRequest = pagination.extend({ search: searchText.optional() })

const choice = <const Choice extends string>(choices: readonly Choice[]) => zod.string().pipe(zod.enum(choices))

const choicesFilter = <const Choice extends string>(choices: readonly Choice[]) => zod.array(choice(choices)).max(choices.length)

const flagFilter = choice(PAGINATION.FLAG_FILTERS)

const sortingBy = <Id extends zod.ZodType<string>>(id: Id) =>
  zod.array(zod.object({ desc: zod.boolean(), id })).max(PAGINATION.MAX_SORTED_COLUMNS)

const sorting = <const Column extends string>(columns: readonly Column[]) => sortingBy(choice(columns)).default([])

export const paginationZodSchemas = {
  choicesFilter,
  flagFilter,
  gridRequest,
  pagination,
  searchText,
  sorting,
  sortingBy,
}
