import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { category } from "~/src/modules/category/category.schema"
import type { Category } from "~/src/modules/category/category.types"
import { categoryZodSchemas } from "~/src/modules/category/category.zod"

export const getCategory = createServerFn({ method: "GET" })
  .middleware([authorized({ category: ["read"] })])
  .validator((input: Category["getCategory"]) => categoryZodSchemas.getCategory.parse(input))
  .handler(async ({ data: { categoryId } }) => {
    const [row] = await db.select().from(category).where(eq(category.id, categoryId)).limit(1)

    if (row === undefined) {
      throw new AppError(ERROR_CODES.NOT_FOUND)
    }

    return row
  })
