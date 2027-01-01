import { toast } from "sonner"

import { showFieldError } from "~/src/integrations/tanstack-form/form.submit"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

export const useSlugConflict = ({ controlId, message }: { readonly controlId: string; readonly message: string }) => {
  const errorMessage = useErrorMessage()

  return ({ error, form }: { readonly error: Error; readonly form: Form<"slug">["fieldErrorTarget"] }): void => {
    if (error.message === ERROR_CODES.CONFLICT.code) {
      showFieldError({ fieldError: { controlId, field: "slug", message }, form })

      return
    }

    toast.error(errorMessage(error))
  }
}
