import type { AnyFieldLikeMetaBase } from "@tanstack/react-form"

export interface Form<TText extends string = string> {
  choiceField: {
    readonly state: { readonly value: TText }
    handleBlur: () => void
    handleChange: (choice: TText) => void
  }
  fieldErrorTarget: {
    setFieldMeta: (field: TText, updater: (meta: AnyFieldLikeMetaBase) => AnyFieldLikeMetaBase) => void
  }
  fieldErrorTiming: { readonly state: { readonly meta: { readonly isBlurred: boolean; readonly isValid: boolean } } }
  fieldErrors: {
    readonly state: {
      readonly meta: Form["fieldErrorTiming"]["state"]["meta"] & {
        readonly errors: readonly (string | Pick<Error, "message"> | undefined)[]
      }
    }
  }
  fileField: {
    readonly state: Form["fieldErrors"]["state"] & { readonly value: { readonly file?: File }["file"] }
    handleBlur: () => void
    handleChange: (file?: File) => void
  }
  stringField: {
    readonly name: string
    readonly state: Form["fieldErrors"]["state"] & { readonly value: string | undefined }
    handleBlur: () => void
    handleChange: (value: string) => void
  }
  submitTarget: Form<TText>["fieldErrorTarget"] & {
    readonly state: { readonly fieldMeta: Partial<Record<TText, AnyFieldLikeMetaBase>>; readonly isValid: boolean }
    handleSubmit: () => Promise<void>
  }
}
