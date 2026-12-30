import type { AnyFieldApi } from "@tanstack/react-form"
import type * as zod from "zod"

import type { Form } from "~/src/integrations/tanstack-form/form.types"

export const isFieldInvalid = ({ state: { meta } }: Form["fieldErrorTiming"]): boolean => meta.isBlurred && !meta.isValid

export const validateOnBlur = ({ fieldApi }: { readonly fieldApi: Pick<AnyFieldApi, "validate"> }): void => {
  void fieldApi.validate("change")
}

export const fieldErrorsOf = ({ error }: { readonly error?: zod.ZodError }): { readonly fields: Record<string, string> } => ({
  fields: Object.fromEntries((error?.issues ?? []).map(({ message, path: [field] }) => [String(field), message])),
})

export const fieldErrorMessage = ([error]: Form["fieldErrors"]["state"]["meta"]["errors"]): string | undefined =>
  typeof error === "string" ? error : error?.message
