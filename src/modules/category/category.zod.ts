import * as zod from "zod"

import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import { choiceOf, paginationSchema, searchTextField, sortingOf } from "~/src/modules/_core/utils/pagination"
import { dateRangeField, idField } from "~/src/modules/_core/utils/zod-fields"
import {
  CATEGORY_ICONS,
  CATEGORY_KINDS,
  CATEGORY_NAME_MAX_LENGTH,
  CATEGORY_SORT_COLUMNS,
  CATEGORY_VISIBILITIES,
} from "~/src/modules/category/category.constants"

const categoryIconSchema = zod.enum(CATEGORY_ICONS)
const categoryKindSchema = zod.enum(CATEGORY_KINDS)
const categoryVisibilitySchema = zod.enum(CATEGORY_VISIBILITIES)

const categoryIdInput = zod.object({
  categoryId: idField,
})

const createCategory = zod.object({
  description: zod.string().exactOptional(),
  icon: categoryIconSchema.exactOptional(),
  kind: categoryKindSchema,
  name: zod.string().min(MIN_FIELD_LENGTH, { error: "nameRequired" }).max(CATEGORY_NAME_MAX_LENGTH, { error: "nameMaxLength" }),
  visibility: categoryVisibilitySchema.exactOptional(),
})

const deleteCategory = categoryIdInput

const categoryFilters = zod.object({
  createdAt: dateRangeField.optional(),
  name: searchTextField.optional(),
  updatedAt: dateRangeField.optional(),
  visibility: zod.array(choiceOf(CATEGORY_VISIBILITIES)).max(CATEGORY_VISIBILITIES.length).optional(),
})

const getCategories = paginationSchema.extend({
  filters: categoryFilters.default({}),
  kind: categoryKindSchema.optional(),
  search: searchTextField.default(""),
  sorting: sortingOf(CATEGORY_SORT_COLUMNS),
})

const getCategory = categoryIdInput

const updateCategory = createCategory
  .exactPartial()
  .extend({
    categoryId: idField,
  })
  .refine((fields) => Object.keys(createCategory.shape).some((key) => Object.hasOwn(fields, key)), {
    error: "atLeastOneFieldRequired",
  })

export const categoryZodSchemas = {
  createCategory,
  deleteCategory,
  getCategories,
  getCategory,
  updateCategory,
}
