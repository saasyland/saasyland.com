import type { JSX } from "react"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PRODUCT } from "~/src/modules/product/product.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface PolarProductFieldErrorProps {
  readonly field: Form["fieldErrors"]
  readonly fieldId: string
}

export const PolarProductFieldError = ({ field, fieldId }: PolarProductFieldErrorProps): JSX.Element | undefined => {
  const format = useFormat()

  if (isFieldInvalid(field)) {
    return (
      <ValidationFieldError
        id={`${fieldId}-error`}
        message={fieldErrorMessage(field.state.meta.errors)}
        namespace="pages.admin.products.form.validations"
        values={{
          minimumPrice: format.currency({ amount: PRODUCT.POLAR_MINIMUM_PRICE, format: I18N.FORMATS.number.price }),
          nameMinLength: POLAR.PRODUCT.NAME_MIN_LENGTH,
        }}
      />
    )
  }
}
