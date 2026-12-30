import type { AnyFieldApi } from "@tanstack/react-form"
import { describe, expect, it, vi } from "vite-plus/test"

import { fieldErrorMessage, isFieldInvalid, validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

const fieldWith = ({ isBlurred, isValid }: { readonly isBlurred: boolean; readonly isValid: boolean }) => ({
  state: { meta: { isBlurred, isValid } },
})

describe(fieldErrorMessage, () => {
  it("extracts the first form error from strings and validation issues", () => {
    expect(fieldErrorMessage(["Required", "Other"])).toBe("Required")
    expect(fieldErrorMessage([{ message: "Invalid email" }])).toBe("Invalid email")
  })

  it("gives no message while there is no error", () => {
    expect(fieldErrorMessage([])).toBeUndefined()
    expect(fieldErrorMessage([undefined])).toBeUndefined()
  })
})

describe("field error timing", () => {
  it("keeps an invalid field quiet while the visitor is still in it", () => {
    expect(isFieldInvalid(fieldWith({ isBlurred: false, isValid: false }))).toBe(false)
  })

  it("shows the error once the visitor has left the field or tried to submit", () => {
    expect(isFieldInvalid(fieldWith({ isBlurred: true, isValid: false }))).toBe(true)
  })

  it("never marks a valid field invalid", () => {
    expect(isFieldInvalid(fieldWith({ isBlurred: true, isValid: true }))).toBe(false)
    expect(isFieldInvalid(fieldWith({ isBlurred: false, isValid: true }))).toBe(false)
  })

  it("validates a field with the change validator when the visitor leaves it", () => {
    const validate = vi.fn<AnyFieldApi["validate"]>()

    validateOnBlur({ fieldApi: { validate } })

    expect(validate).toHaveBeenCalledExactlyOnceWith("change")
  })
})
