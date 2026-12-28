import * as zod from "zod"

import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"
import { CATEGORY } from "~/src/modules/category/category.constants"
import type { category } from "~/src/modules/category/category.schema"

const categoryKind = zod.enum(CATEGORY.KINDS)

const categoryIdInput = zod.object({
  categoryId: fieldsZodSchemas.id,
})

const createCategory = zod.object({
  description: zod.string().exactOptional(),
  icon: zod.enum(CATEGORY.ICONS).exactOptional(),
  kind: categoryKind,
  name: zod.string().min(ZOD_FIELDS.MIN_LENGTH, { error: "nameRequired" }).max(CATEGORY.NAME_MAX_LENGTH, { error: "nameMaxLength" }),
  visibility: zod.enum(CATEGORY.VISIBILITIES).exactOptional(),
} satisfies ColumnFields<typeof category>)

const categoryFilters = zod.object({
  createdAt: fieldsZodSchemas.dateRange.optional(),
  name: paginationZodSchemas.searchText.optional(),
  updatedAt: fieldsZodSchemas.dateRange.optional(),
  visibility: paginationZodSchemas.choicesFilter(CATEGORY.VISIBILITIES).optional(),
})

const getCategories = paginationZodSchemas.gridRequest
  .extend({ filters: categoryFilters.default({}), sorting: paginationZodSchemas.sorting(CATEGORY.SORT_COLUMNS) })
  .extend({ kind: categoryKind.optional() } satisfies ColumnFields<typeof category>)

const updateCategory = createCategory
  .exactPartial()
  .extend({
    categoryId: fieldsZodSchemas.id,
  })
  .refine((input) => Object.keys(input).some((key) => key !== "categoryId"), {
    error: "atLeastOneFieldRequired",
  })

export const categoryZodSchemas = {
  categoryIdInput,
  createCategory,
  getCategories,
  updateCategory,
}
