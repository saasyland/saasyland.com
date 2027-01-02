import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { category } from "~/src/modules/category/category.schema"
import type { Category } from "~/src/modules/category/category.types"
import { categoryZodSchemas } from "~/src/modules/category/category.zod"

export const getCategory = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([authorized({ category: ["read"] })])
  .validator((input: Category["categoryIdInput"]) => categoryZodSchemas.categoryIdInput.parse(input))
  .handler(async ({ data: { categoryId } }) => foundRow(await db.select().from(category).where(eq(category.id, categoryId)).limit(1)))
