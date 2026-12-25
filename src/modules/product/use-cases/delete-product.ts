import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { foundRow } from "~/src/modules/_core/utils/rows"
import { PRODUCT_MUTATION_KEYS } from "~/src/modules/product/product.constants"
import { product } from "~/src/modules/product/product.schema"
import type { Product } from "~/src/modules/product/product.types"
import { productZodSchemas } from "~/src/modules/product/product.zod"

export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([authorized({ product: ["delete"] })])
  .validator((input: Product["deleteProduct"]) => productZodSchemas.deleteProduct.parse(input))
  .handler(async ({ data }) => foundRow(await db.delete(product).where(eq(product.id, data.productId)).returning({ id: product.id })))

export const deleteProductMutation = mutationOptions({
  mutationFn: (data: Product["deleteProduct"]) => deleteProduct({ data }),
  mutationKey: PRODUCT_MUTATION_KEYS.DELETE,
})
