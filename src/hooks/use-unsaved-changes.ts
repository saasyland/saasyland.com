import { useRef } from "react"

import { evaluate } from "@tanstack/react-form"

interface EditedForm<TValues> {
  readonly state: { readonly isTouched: boolean; readonly values: TValues }
}

export interface UnsavedChanges<TValues> {
  readonly isUnsaved: (form: EditedForm<TValues>) => boolean
  readonly markSaved: (values: TValues) => void
}

export const useUnsavedChanges = <TValues>(defaultValues: TValues): UnsavedChanges<TValues> => {
  const saved = useRef(defaultValues)

  return {
    isUnsaved: (form) => form.state.isTouched && !evaluate(form.state.values, saved.current),
    markSaved: (values) => {
      saved.current = values
    },
  }
}
