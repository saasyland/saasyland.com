import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { foundRow } from "~/src/modules/_core/utils/rows"
import { product } from "~/src/modules/product/product.schema"
import type { Product } from "~/src/modules/product/product.types"
import { productZodSchemas } from "~/src/modules/product/product.zod"

export const getProduct = createServerFn({ method: "GET" })
  .middleware([authorized({ product: ["read"] })])
  .validator((input: Product["getProduct"]) => productZodSchemas.getProduct.parse(input))
  .handler(async ({ data: { productId } }) => foundRow(await db.select().from(product).where(eq(product.id, productId)).limit(1)))
