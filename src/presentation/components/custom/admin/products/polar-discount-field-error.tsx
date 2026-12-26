import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import {
  POLAR_DISCOUNT_CODE_MAX_LENGTH,
  POLAR_DISCOUNT_CODE_MIN_LENGTH,
  POLAR_DISCOUNT_PERCENT_RANGE,
} from "~/src/integrations/polar/polar.constants"
import { POLAR_DISCOUNT_MINIMUM_AMOUNT } from "~/src/integrations/polar/polar.discounts"
import { type FieldErrors, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface PolarDiscountFieldErrorProps {
  readonly field: FieldErrors
  readonly fieldId: string
}

export const PolarDiscountFieldError = ({ field, fieldId }: PolarDiscountFieldErrorProps): JSX.Element | undefined => {
  const format = useFormatter()

  if (isFieldInvalid(field)) {
    return (
      <ValidationFieldError
        id={`${fieldId}-error`}
        message={fieldErrorMessage(field.state.meta.errors)}
        namespace="pages.admin.discounts.form.validations"
        params={{
          amountTooLow: { min: format.number(POLAR_DISCOUNT_MINIMUM_AMOUNT, CURRENCY_FORMAT) },
          codeFormat: { max: POLAR_DISCOUNT_CODE_MAX_LENGTH, min: POLAR_DISCOUNT_CODE_MIN_LENGTH },
          percentRange: { max: POLAR_DISCOUNT_PERCENT_RANGE.MAX, min: POLAR_DISCOUNT_PERCENT_RANGE.MIN },
        }}
      />
    )
  }
}
