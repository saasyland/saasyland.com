import type { JSX } from "react"

import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { BUSINESS_PROFILE_VALIDATION_PARAMS } from "~/src/modules/business-profile/business-profile.constants"

import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

interface BusinessFieldErrorProps {
  readonly field: {
    readonly state: { readonly meta: { readonly errors: readonly unknown[]; readonly isBlurred: boolean; readonly isValid: boolean } }
  }
  readonly fieldId: string
}

export const BusinessFieldError = ({ field, fieldId }: BusinessFieldErrorProps): JSX.Element | undefined => {
  if (!isFieldInvalid(field)) {
    return
  }

  return (
    <ValidationFieldError
      id={`${fieldId}-error`}
      message={fieldErrorMessage(field.state.meta.errors)}
      namespace="business-profile.validations"
      params={BUSINESS_PROFILE_VALIDATION_PARAMS}
    />
  )
}
