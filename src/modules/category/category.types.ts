import type * as zod from "zod"

import type { category } from "~/src/modules/category/category.schema"
import type { categoryZodSchemas } from "~/src/modules/category/category.zod"

export interface Category {
  select: typeof category.$inferSelect
  insert: typeof category.$inferInsert
  categoryIdInput: zod.input<typeof categoryZodSchemas.categoryIdInput>
  categoryList: zod.output<typeof categoryZodSchemas.getCategories>
  createCategory: zod.input<typeof categoryZodSchemas.createCategory>
  getCategories: zod.input<typeof categoryZodSchemas.getCategories>
  updateCategory: zod.input<typeof categoryZodSchemas.updateCategory>
}
