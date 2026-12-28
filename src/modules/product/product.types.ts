import type * as zod from "zod"

import type { product } from "~/src/modules/product/product.schema"
import type { productZodSchemas } from "~/src/modules/product/product.zod"

export interface Product {
  select: typeof product.$inferSelect
  insert: typeof product.$inferInsert
  archiveProduct: zod.input<typeof productZodSchemas.archiveProduct>
  createProduct: zod.input<typeof productZodSchemas.createProduct>
  createProductForm: Omit<Product["createProduct"], "price"> & { readonly price: string }
  editProductForm: zod.input<typeof productZodSchemas.editProductForm>
  updateProduct: zod.input<typeof productZodSchemas.updateProduct>
}
