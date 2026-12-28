import type { PropsWithChildren, ReactNode } from "react"

import { render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { getTestMessages, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PasswordRequirements } from "~/src/presentation/components/custom/auth/password-requirements"

import validations from "~/messages/en-US/auth.validations.json"

const REQUIREMENTS_ID = "password-requirements"
const LENGTH_RULE = matchableText({
  message: validations.atLeastMinCharactersLong,
  values: { passwordMinLength: AUTH.LIMITS.passwordMinLength },
})

const MessagesProvider = ({ children }: PropsWithChildren) => (
  <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
    {children}
  </IntlProvider>
)

const renderWithMessages = (ui: ReactNode): ReturnType<typeof render> => render(ui, { wrapper: MessagesProvider })

describe("password requirements component", () => {
  it("lists the length rule as unmet until the password is long enough, whatever characters it uses", () => {
    const { rerender } = renderWithMessages(<PasswordRequirements id={REQUIREMENTS_ID} password="" />)

    expect(screen.getAllByRole("listitem")).toHaveLength(1)
    expect(screen.getByRole("listitem")).toHaveTextContent(LENGTH_RULE)
    expect(screen.getByText(validations.requirementNotMet)).toHaveClass("sr-only")

    rerender(<PasswordRequirements id={REQUIREMENTS_ID} password={"a".repeat(AUTH.LIMITS.passwordMinLength - 1)} />)

    expect(screen.getByText(validations.requirementNotMet)).toBeInTheDocument()

    rerender(<PasswordRequirements id={REQUIREMENTS_ID} password={"a".repeat(AUTH.LIMITS.passwordMinLength)} />)

    expect(screen.getByText(validations.requirementMet)).toHaveClass("sr-only")
  })

  it("says that the password is checked against known data breaches on submit, under the id inputs describe themselves with", () => {
    const { container } = renderWithMessages(<PasswordRequirements id={REQUIREMENTS_ID} password="" />)

    expect(screen.getByText(validations.breachCheck)).toBeVisible()
    expect(container.querySelector(`#${REQUIREMENTS_ID}`)).toContainElement(screen.getByText(validations.breachCheck))
  })
})
