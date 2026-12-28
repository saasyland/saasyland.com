import { describe, expect, it } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { fieldErrorsOf } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { newProductValues, productTerms } from "~/src/modules/product/product.form"
import { productZodSchemas } from "~/src/modules/product/product.zod"

const STARTER_KIT = {
  description: "A starter kit.",
  name: "Starter kit",
  price: "1.012,50 $",
  visibility: POLAR.PRODUCT.STATUS.PUBLIC,
}

describe(newProductValues, () => {
  it("starts a public product with nothing filled in", () => {
    expect(newProductValues()).toStrictEqual({ description: "", name: "", price: "", visibility: POLAR.PRODUCT.STATUS.PUBLIC })
  })
})

describe("the price of a new product", () => {
  it("reads the price as the reader's locale writes it", () => {
    expect(productTerms({ locale: I18N.SUPPORTED_LOCALE.DE_DE, productForm: STARTER_KIT })).toStrictEqual({
      ...STARTER_KIT,
      price: 1012.5,
    })
  })

  it.each([
    { amount: 19, typed: "19" },
    { amount: 19, typed: "$19.00" },
    { amount: 19.5, typed: "$19.50" },
  ])("reads $typed as $amount", ({ amount, typed }) => {
    expect(productTerms({ locale: I18N.DEFAULT_LOCALE, productForm: { ...STARTER_KIT, price: typed } })).toStrictEqual({
      ...STARTER_KIT,
      price: amount,
    })
  })

  it.each(["", "free"])("refuses the price %j, which is missing or no number", (typed) => {
    const terms = productTerms({ locale: I18N.SUPPORTED_LOCALE.DE_DE, productForm: { ...STARTER_KIT, price: typed } })

    expect(fieldErrorsOf(productZodSchemas.createProduct.safeParse(terms)).fields).toStrictEqual({
      price: POLAR.PRODUCT.VALIDATION.PRICE_TOO_LOW,
    })
  })
})
