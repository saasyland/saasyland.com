import { describe, expect, it } from "vite-plus/test"

import { POLAR_PRODUCT_VALIDATION, POLAR_PRODUCT_VISIBILITY } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { newPolarProductSchema } from "~/src/modules/product/product.form"

const STARTER_KIT = {
  description: "A starter kit.",
  name: "Starter kit",
  price: "1.012,50 $",
  visibility: POLAR_PRODUCT_VISIBILITY.PUBLIC,
}

describe("newPolarProductSchema", () => {
  it("reads the price as the reader's locale writes it", () => {
    expect(newPolarProductSchema("de-DE").parse(STARTER_KIT)).toStrictEqual({ ...STARTER_KIT, price: 1012.5 })
  })

  it.each([
    { amount: 19, price: "19" },
    { amount: 19, price: "$19.00" },
    { amount: 19.5, price: "$19.50" },
  ])("reads $price as $amount", ({ amount, price }) => {
    expect(newPolarProductSchema(I18N.DEFAULT_LOCALE).parse({ ...STARTER_KIT, price })).toStrictEqual({ ...STARTER_KIT, price: amount })
  })

  it("refuses a price that is missing or no number", () => {
    for (const price of ["", "free"]) {
      expect(newPolarProductSchema("de-DE").safeParse({ ...STARTER_KIT, price }).error?.issues).toStrictEqual([
        expect.objectContaining({ message: POLAR_PRODUCT_VALIDATION.PRICE_TOO_LOW, path: ["price"] }),
      ])
    }
  })
})
