import { NumberParser } from "@internationalized/number"
import * as zod from "zod"

import { polarProductZodSchemas } from "~/src/integrations/polar/polar.products"

import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"

export const newPolarProductSchema = (locale: string) =>
  polarProductZodSchemas.createProduct.extend({
    price: zod
      .string()
      .transform((text) => new NumberParser(locale, { currency: DEFAULT_CURRENCY_CODE, style: "currency" }).parse(text))
      .pipe(polarProductZodSchemas.createProduct.shape.price),
  })

export type NewPolarProductValues = zod.input<ReturnType<typeof newPolarProductSchema>>
