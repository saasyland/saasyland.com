import type { JSX } from "react"

import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { COURSE } from "~/src/modules/course/course.constants"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface CourseFieldErrorProps {
  readonly field: Form["fieldErrors"]
  readonly fieldId: string
}

export const CourseFieldError = ({ field, fieldId }: CourseFieldErrorProps): JSX.Element | undefined => {
  if (isFieldInvalid(field)) {
    return (
      <ValidationFieldError
        id={`${fieldId}-error`}
        message={fieldErrorMessage(field.state.meta.errors)}
        namespace={NAMESPACES.COURSE.VALIDATIONS}
        values={COURSE.LIMITS}
      />
    )
  }
}
