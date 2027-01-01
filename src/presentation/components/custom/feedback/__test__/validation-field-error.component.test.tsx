import type { ReactNode } from "react"

import compile from "@eloqnt/icu-minify/compile"
import { render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { fieldErrorMessage } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ValidationFieldError } from "~/src/presentation/components/custom/feedback/validation-field-error"

import errorsMessages from "~/messages/en-US/errors.json"

const NAMESPACE = "sample.validations"

const messages = {
  errors: errorsMessages,
  sample: { validations: { required: "This field is required.", tooShort: compile("Use at least {min} characters.") } },
}

const renderWithMessages = (node: ReactNode): ReturnType<typeof render> =>
  render(
    <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages}>
      {node}
    </IntlProvider>,
  )

describe("validationFieldError", () => {
  it("renders nothing when there is no message", () => {
    const { container } = renderWithMessages(<ValidationFieldError message={fieldErrorMessage([])} namespace={NAMESPACE} />)

    expect(container).toBeEmptyDOMElement()
  })

  it("translates a validation key through the given namespace", () => {
    renderWithMessages(<ValidationFieldError message="required" namespace={NAMESPACE} />)

    expect(screen.getByText(messages.sample.validations.required)).toBeInTheDocument()
  })

  it("passes interpolation params through for the key that declares them", () => {
    renderWithMessages(<ValidationFieldError message="tooShort" namespace={NAMESPACE} values={{ min: 8 }} />)

    expect(screen.getByText("Use at least 8 characters.")).toBeInTheDocument()
  })

  it("falls back to the generic validation message when the namespace has no translation for the error", () => {
    renderWithMessages(<ValidationFieldError id="email-error" message="notATranslatedCode" namespace={NAMESPACE} />)

    expect(screen.getByText(errorsMessages.codes.VALIDATION_ERROR)).toHaveAttribute("id", "email-error")
    expect(screen.queryByText(/notATranslatedCode/u)).not.toBeInTheDocument()
  })
})
