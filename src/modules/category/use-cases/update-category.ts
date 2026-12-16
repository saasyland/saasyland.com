import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { CATEGORY_MUTATION_KEYS } from "~/src/modules/category/category.constants"
import { category } from "~/src/modules/category/category.schema"
import type { Category } from "~/src/modules/category/category.types"
import { categoryZodSchemas } from "~/src/modules/category/category.zod"

export const updateCategory = createServerFn({ method: "POST" })
  .middleware([authorized({ category: ["update"] })])
  .validator((input: Category["updateCategory"]) => categoryZodSchemas.updateCategory.parse(input))
  .handler(async ({ data }) => {
    const { categoryId, ...fields } = data

    const [row] = await db.update(category).set(fields).where(eq(category.id, categoryId)).returning()

    if (row === undefined) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    return row
  })

export const updateCategoryMutation = mutationOptions({
  mutationFn: (data: Category["updateCategory"]) => updateCategory({ data }),
  mutationKey: CATEGORY_MUTATION_KEYS.UPDATE,
})
