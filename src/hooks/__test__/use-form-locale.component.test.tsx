import { noop } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { useFormLocale } from "~/src/hooks/use-form-locale"

const renderWithErrorAt = (path: string) => {
  const state = {
    errorMap: { onChange: { [path]: [{ message: "invalid" }] } },
    fieldMeta: { [path]: { isBlurred: true } },
    values: { title: {} },
  }
  const validate = vi.fn<(cause: "change") => void>()
  const form = { store: { get: () => state, subscribe: () => ({ unsubscribe: noop }) }, validate }
  const { result } = renderHook(() => useFormLocale({ form, localized: ({ title }) => ({ texts: { title } }) }))

  return { result, validate }
}

describe("useFormLocale", () => {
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
