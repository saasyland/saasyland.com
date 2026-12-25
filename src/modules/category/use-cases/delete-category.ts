import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { foundRow } from "~/src/modules/_core/utils/rows"
import { CATEGORY_MUTATION_KEYS } from "~/src/modules/category/category.constants"
import { category } from "~/src/modules/category/category.schema"
import type { Category } from "~/src/modules/category/category.types"
import { categoryZodSchemas } from "~/src/modules/category/category.zod"

export const deleteCategory = createServerFn({ method: "POST" })
  .middleware([authorized({ category: ["delete"] })])
  .validator((input: Category["deleteCategory"]) => categoryZodSchemas.deleteCategory.parse(input))
  .handler(async ({ data }) => foundRow(await db.delete(category).where(eq(category.id, data.categoryId)).returning({ id: category.id })))

export const deleteCategoryMutation = mutationOptions({
  mutationFn: (data: Category["deleteCategory"]) => deleteCategory({ data }),
  mutationKey: CATEGORY_MUTATION_KEYS.DELETE,
})
