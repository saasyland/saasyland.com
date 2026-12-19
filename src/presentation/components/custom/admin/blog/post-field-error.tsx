import type { JSX } from "react"

import { type FieldErrors, fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"

import { ValidationFieldError } from "~/src/presentation/components/custom/validation-field-error"

interface PostFieldErrorProps {
  readonly field: FieldErrors
  readonly fieldId: string
}

export const PostFieldError = ({ field, fieldId }: PostFieldErrorProps): JSX.Element | undefined => {
  if (!isFieldInvalid(field)) {
    return
  }

  return (
    <ValidationFieldError
      id={`${fieldId}-error`}
      message={fieldErrorMessage(field.state.meta.errors)}
      namespace="pages.admin.blog.editor.validation"
    />
  )
}
