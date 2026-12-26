import type { JSX } from "react"

import { type FieldErrors, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE_VALIDATION_PARAMS } from "~/src/modules/course/course.constants"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface CourseFieldErrorProps {
  readonly field: FieldErrors
  readonly fieldId: string
}

export const CourseFieldError = ({ field, fieldId }: CourseFieldErrorProps): JSX.Element | undefined => {
  if (isFieldInvalid(field)) {
    return (
      <ValidationFieldError
        id={`${fieldId}-error`}
        message={fieldErrorMessage(field.state.meta.errors)}
        namespace="course.validations"
        params={COURSE_VALIDATION_PARAMS}
      />
    )
  }
}
