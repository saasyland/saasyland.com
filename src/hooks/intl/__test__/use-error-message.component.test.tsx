import type { ReactNode } from "react"

import { renderHook } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

const MESSAGES = {
  auth: {
    errors: {
      INVALID_PASSWORD: "Invalid password.",
    },
  },
  errors: {
    codes: {
      FORBIDDEN: "You don't have permission to do this.",
      INTERNAL_ERROR: "Something went wrong.",
      VALIDATION_ERROR: "Please check the form and try again.",
    },
  },
}

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={MESSAGES}>
    {children}
  </IntlProvider>
)

const renderErrorMessage = () => renderHook(() => useErrorMessage(), { wrapper }).result.current

describe("use error message", () => {
  it("translates a code of Better Auth", () => {
    const errorMessage = renderErrorMessage()

    expect(errorMessage(new Error(ERROR_CODES.INVALID_PASSWORD.code))).toBe("Invalid password.")
  })

  it("reports a code without a message of its own as an unexpected failure", () => {
    const errorMessage = renderErrorMessage()

    expect(errorMessage(new Error(ERROR_CODES.FAILED_TO_CREATE_USER.code))).toBe("Something went wrong.")
  })

  it("translates other server errors by code", () => {
    const errorMessage = renderErrorMessage()

    expect(errorMessage(new Error(ERROR_CODES.FORBIDDEN.code))).toBe("You don't have permission to do this.")
  })

  it("reports validation failures with the generic validation message", () => {
    const errorMessage = renderErrorMessage()

    expect(errorMessage(new Error(ERROR_CODES.VALIDATION_ERROR.code))).toBe("Please check the form and try again.")
  })
})

describe("the message of a validation error", () => {
  it.each(["ZodError", "ValidationError"])("translates a native %s without leaking validation internals", (name) => {
    const error = new Error("private field details")
    error.name = name

    expect(renderErrorMessage()(error)).toBe("Please check the form and try again.")
  })

  it("hides an unexpected server error message", () => {
    expect(renderErrorMessage()(new Error("private database details"))).toBe("Something went wrong.")
  })
})
