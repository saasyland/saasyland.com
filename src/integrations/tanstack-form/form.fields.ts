import type { ValidationCause } from "@tanstack/react-form"
import * as zod from "zod"

interface FieldErrorTiming {
  readonly state: { readonly meta: { readonly isBlurred: boolean; readonly isValid: boolean } }
}

export interface FieldErrors {
  readonly state: { readonly meta: FieldErrorTiming["state"]["meta"] & { readonly errors: readonly unknown[] } }
}

export interface StringField {
  readonly name: string
  readonly state: FieldErrors["state"] & { readonly value: string | undefined }
  handleBlur: () => void
  handleChange: (value: string) => void
}

export interface FileField {
  readonly state: FieldErrors["state"] & { readonly value: { readonly file?: File }["file"] }
  handleBlur: () => void
  handleChange: (file?: File) => void
}

export const isFieldInvalid = ({ state: { meta } }: FieldErrorTiming): boolean => meta.isBlurred && !meta.isValid

interface BlurredField {
  readonly fieldApi: { validate: (cause: ValidationCause) => unknown }
}

export const validateOnBlur = ({ fieldApi }: BlurredField): void => {
  void fieldApi.validate("change")
}

const fieldErrorSchema = zod.union([zod.string(), zod.object({ message: zod.string() }).transform(({ message }) => message)])

export const fieldErrorMessage = ([error]: readonly unknown[]): string => fieldErrorSchema.safeParse(error).data ?? ""
