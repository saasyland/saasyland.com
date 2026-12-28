import type { JSX } from "react"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface PolarDiscountFieldErrorProps {
  readonly field: Form["fieldErrors"]
  readonly fieldId: string
}

export const PolarDiscountFieldError = ({ field, fieldId }: PolarDiscountFieldErrorProps): JSX.Element | undefined => {
  const format = useFormat()

  if (isFieldInvalid(field)) {
    return (
      <ValidationFieldError
        id={`${fieldId}-error`}
        message={fieldErrorMessage(field.state.meta.errors)}
        namespace="pages.admin.discounts.form.validations"
        values={{
          codeMaxLength: POLAR.DISCOUNT.CODE_MAX_LENGTH,
          codeMinLength: POLAR.DISCOUNT.CODE_MIN_LENGTH,
          minimumAmount: format.currency({ amount: POLAR.DISCOUNT.MINIMUM_AMOUNT, format: I18N.FORMATS.number.price }),
          percentMax: POLAR.DISCOUNT.PERCENT_RANGE.MAX,
          percentMin: POLAR.DISCOUNT.PERCENT_RANGE.MIN,
        }}
      />
    )
  }
}
