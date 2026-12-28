import { NumberParser } from "@internationalized/number"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import type { Product } from "~/src/modules/product/product.types"

export const newProductValues = (): Product["createProductForm"] => ({
  description: "",
  name: "",
  price: "",
  visibility: POLAR.PRODUCT.STATUS.PUBLIC,
})

export const productTerms = ({
  locale,
  productForm,
}: {
  readonly locale: I18n["locale"]
  readonly productForm: Product["createProductForm"]
}): Product["createProduct"] => ({
  ...productForm,
  price: new NumberParser(locale, { ...I18N.FORMATS.number.currency, currency: DEFAULT_CURRENCY.CODE }).parse(productForm.price),
})
