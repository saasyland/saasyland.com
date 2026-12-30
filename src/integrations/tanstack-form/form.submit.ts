import type { SubmitEvent } from "react"
import { flushSync } from "react-dom"

import { FORM } from "~/src/integrations/tanstack-form/form.constants"
import type { Form } from "~/src/integrations/tanstack-form/form.types"

const isFieldName = <TName extends string>(fieldMeta: Form<TName>["submitTarget"]["state"]["fieldMeta"], name: string): name is TName =>
  Object.hasOwn(fieldMeta, name)

export const submitForm = async <TName extends string>({
  event,
  form,
  revealInvalid,
}: {
  readonly event: SubmitEvent<HTMLFormElement>
  readonly form: Form<TName>["submitTarget"]
  readonly revealInvalid?: () => void
}): Promise<void> => {
  event.preventDefault()
  const element = event.currentTarget
  await form.handleSubmit()
  if (form.state.isValid) {
    return
  }

  const { fieldMeta } = form.state
  flushSync(() => {
    for (const name of Object.keys(fieldMeta).filter((key) => isFieldName(fieldMeta, key))) {
      form.setFieldMeta(name, (meta) => ({ ...meta, isBlurred: true }))
    }

    revealInvalid?.()
  })
  element.querySelector<HTMLElement>(FORM.INVALID_CONTROL_SELECTOR)?.focus()
}

export const showFieldError = <TName extends string>({
  fieldError: { controlId, field, message },
  form,
}: {
  readonly fieldError: {
    readonly controlId: string
    readonly field: TName
    readonly message: string
  }
  readonly form: Form<TName>["fieldErrorTarget"]
}): void => {
  flushSync(() => {
    form.setFieldMeta(field, (meta) => ({ ...meta, errorMap: { ...meta.errorMap, onSubmit: message }, isBlurred: true }))
  })
  document.querySelector<HTMLElement>(`[id="${controlId}"]`)?.focus()
}
