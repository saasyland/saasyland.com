import type { ComponentProps, JSX } from "react"

import { fieldErrorMessage, isFieldInvalid } from "~/src/integrations/tanstack-form/form.fields"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

interface PostFieldErrorProps extends Readonly<Pick<ComponentProps<typeof ValidationFieldError>, "id">> {
  readonly field: Form["fieldErrors"]
}

export const PostFieldError = ({ field, ...props }: PostFieldErrorProps): JSX.Element | undefined => {
  if (isFieldInvalid(field)) {
    return (
      <ValidationFieldError
        message={fieldErrorMessage(field.state.meta.errors)}
        namespace="pages.admin.blog.editor.validation"
        {...props}
      />
    )
  }
}
