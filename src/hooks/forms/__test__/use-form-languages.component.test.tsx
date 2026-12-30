import type { AnyFormApi } from "@tanstack/react-form"
import { noop } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormLanguages } from "~/src/hooks/forms/use-form-languages"

const renderWithErrorAt = (path: string) => {
  const state = {
    errorMap: { onChange: { [path]: [{ message: "invalid" }] } },
    fieldMeta: { [path]: { isBlurred: true } },
    values: { title: {} },
  }
  const validate = vi.fn<AnyFormApi["validate"]>()
  const form = { store: { get: () => state, subscribe: () => ({ unsubscribe: noop }) }, validate }
  const { result } = renderHook(() => useFormLanguages({ form, texts: ["title"] }))

  return { result, validate }
}

describe(useFormLanguages, () => {
  it.each(I18N.SUPPORTED_LOCALES)("shows %s and validates again when a text in it is invalid", (locale) => {
    const { result, validate } = renderWithErrorAt(`title.${locale}`)

    act(() => {
      result.current.showFirstInvalid()
    })

    expect(result.current.locale).toBe(locale)
    expect(validate).toHaveBeenCalledExactlyOnceWith("change")
  })

  it("keeps the language and validates nothing again when the invalid field is not translated", () => {
    const { result, validate } = renderWithErrorAt("slug")

    act(() => {
      result.current.showFirstInvalid()
    })

    expect(result.current.locale).toBe(I18N.DEFAULT_LOCALE)
    expect(validate).not.toHaveBeenCalled()
  })
})
