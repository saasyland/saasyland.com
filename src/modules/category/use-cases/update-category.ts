import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { CATEGORY } from "~/src/modules/category/category.constants"
import { category } from "~/src/modules/category/category.schema"
import type { Category } from "~/src/modules/category/category.types"
import { categoryZodSchemas } from "~/src/modules/category/category.zod"

export const updateCategory = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ category: ["update"] })])
  .validator((input: Category["updateCategory"]) => categoryZodSchemas.updateCategory.parse(input))
  .handler(async ({ data }) => {
    const { categoryId, ...fields } = data

    return foundRow(await db.update(category).set(fields).where(eq(category.id, categoryId)).returning())
  })

export const updateCategoryMutation = mutationOptions({
  mutationFn: (data: Category["updateCategory"]) => updateCategory({ data }),
  mutationKey: CATEGORY.MUTATION_KEYS.UPDATE,
})
