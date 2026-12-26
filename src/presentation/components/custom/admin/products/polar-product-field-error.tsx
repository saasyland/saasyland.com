import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import { POLAR_PRODUCT_NAME_MIN_LENGTH } from "~/src/integrations/polar/polar.constants"
import { POLAR_PRODUCT_MINIMUM_PRICE } from "~/src/integrations/polar/polar.products"
import { type FieldErrors, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface PolarProductFieldErrorProps {
  readonly field: FieldErrors
  readonly fieldId: string
}

export const PolarProductFieldError = ({ field, fieldId }: PolarProductFieldErrorProps): JSX.Element | undefined => {
  const format = useFormatter()

  if (isFieldInvalid(field)) {
    return (
      <ValidationFieldError
        id={`${fieldId}-error`}
        message={fieldErrorMessage(field.state.meta.errors)}
        namespace="pages.admin.products.form.validations"
        params={{
          nameTooShort: { min: POLAR_PRODUCT_NAME_MIN_LENGTH },
          priceTooLow: { min: format.number(POLAR_PRODUCT_MINIMUM_PRICE, CURRENCY_FORMAT) },
        }}
      />
    )
  }
}
