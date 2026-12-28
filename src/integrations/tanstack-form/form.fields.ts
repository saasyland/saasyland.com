import type { ValidationCause } from "@tanstack/react-form"
import type * as zod from "zod"

import type { Form } from "~/src/integrations/tanstack-form/form.types"
import { formZodSchemas } from "~/src/integrations/tanstack-form/form.zod"

export const isFieldInvalid = ({ state: { meta } }: Form["fieldErrorTiming"]): boolean => meta.isBlurred && !meta.isValid

export const validateOnBlur = ({ fieldApi }: { readonly fieldApi: { validate: (cause: ValidationCause) => unknown } }): void => {
  void fieldApi.validate("change")
}

export const fieldErrorsOf = ({ error }: zod.ZodSafeParseResult<unknown>): { readonly fields: Record<string, string> } => ({
  fields: Object.fromEntries((error?.issues ?? []).map(({ message, path: [field] }) => [String(field), message])),
})

export const fieldErrorMessage = ([error]: readonly unknown[]): string | undefined => formZodSchemas.fieldError.safeParse(error).data
