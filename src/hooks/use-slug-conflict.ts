import { toast } from "sonner"

import { type FieldErrorTarget, showFieldError } from "~/src/integrations/tanstack-form/form.submit"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"

import { useErrorMessage } from "~/src/hooks/use-error-message"

interface SlugField {
  readonly controlId: string
  readonly message: string
}

interface RefusedSave {
  readonly error: Error
  readonly form: FieldErrorTarget<"slug">
}

export const useSlugConflict = ({ controlId, message }: SlugField): ((refused: RefusedSave) => void) => {
  const errorMessage = useErrorMessage()

  return ({ error, form }) => {
    if (error.message === ERROR_CODES.CONFLICT) {
      showFieldError({ fieldError: { controlId, field: "slug", message }, form })

      return
    }

    toast.error(errorMessage(error))
  }
}
