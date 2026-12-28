import * as zod from "zod"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { PRODUCT } from "~/src/modules/product/product.constants"
import type { product } from "~/src/modules/product/product.schema"

const productIdInput = zod.object({ productId: fieldsZodSchemas.id })

const editProductForm = zod
  .object({
    description: zod.string().trim().nonempty(POLAR.PRODUCT.VALIDATION.DESCRIPTION_REQUIRED),
    name: zod.string().trim().min(POLAR.PRODUCT.NAME_MIN_LENGTH, POLAR.PRODUCT.VALIDATION.NAME_TOO_SHORT),
  } satisfies ColumnFields<typeof product>)
  .extend({ visibility: zod.enum(POLAR.PRODUCT.VISIBILITIES) })

const createProduct = editProductForm.extend({
  price: zod
    .number({ error: POLAR.PRODUCT.VALIDATION.PRICE_TOO_LOW })
    .min(PRODUCT.POLAR_MINIMUM_PRICE, POLAR.PRODUCT.VALIDATION.PRICE_TOO_LOW),
})

const archiveProduct = productIdInput.extend({ archived: zod.boolean() })

const updateProduct = editProductForm.extend({ visibility: editProductForm.shape.visibility.exactOptional() }).extend(productIdInput.shape)

export const productZodSchemas = {
  archiveProduct,
  createProduct,
  editProductForm,
  updateProduct,
}
