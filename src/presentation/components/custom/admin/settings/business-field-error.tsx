import type { JSX } from "react"

import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { BUSINESS_PROFILE } from "~/src/modules/business-profile/business-profile.constants"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface BusinessFieldErrorProps {
  readonly field: Form["fieldErrors"]
  readonly fieldId: string
}

export const BusinessFieldError = ({ field, fieldId }: BusinessFieldErrorProps): JSX.Element | undefined => {
  if (isFieldInvalid(field)) {
    return (
      <ValidationFieldError
        id={`${fieldId}-error`}
        message={fieldErrorMessage(field.state.meta.errors)}
        namespace={NAMESPACES.BUSINESS_PROFILE.VALIDATIONS}
        values={BUSINESS_PROFILE.LIMITS}
      />
    )
  }
}
