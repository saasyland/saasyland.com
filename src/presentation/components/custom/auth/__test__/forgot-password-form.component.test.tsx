import type { ReactNode } from "react"

import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { formattedText, getTestMessages, matchableText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import type { requestPasswordResetMutation } from "~/src/modules/verification/use-cases/request-password-reset"
import { RESEND_COOLDOWN_SECONDS, VERIFICATION_MUTATION_KEYS } from "~/src/modules/verification/verification.constants"

import { reportBrowserTimezone } from "~/src/lib/testing/lib/browser-timezone"
import { fill } from "~/src/lib/testing/lib/fill"
import { createTestRouter, renderWithRouter as render } from "~/src/lib/testing/lib/render"

import { ForgotPasswordForm } from "~/src/presentation/components/custom/auth/forgot-password-form"

import authValidationMessages from "~/messages/en-US/auth.validations.json"
import resendMessages from "~/messages/en-US/components.custom.email-link-resend.json"
import pagesAuthForgotPasswordMessages from "~/messages/en-US/pages.auth.forgot-password.json"
import { ROUTES } from "~/src/routes"

const TEST_EMAIL = "user@example.com"
const FIRST_REQUEST = new Date("2026-12-19T10:00:00.000Z")
const VISITOR_TIMEZONE = "Asia/Tokyo"
const RETRY_TIME = "8:00 PM"

const enMessages = getTestMessages("en-US")

const requestPasswordResetMock = vi.hoisted(() => vi.fn<NonNullable<typeof requestPasswordResetMutation.mutationFn>>())
const toastErrorMock = vi.fn<typeof toast.error>()

vi.mock(import("~/src/modules/verification/use-cases/request-password-reset"), () => ({
  requestPasswordResetMutation: { mutationFn: requestPasswordResetMock, mutationKey: VERIFICATION_MUTATION_KEYS.REQUEST_PASSWORD_RESET },
}))

const renderWithAuthMessages = ({ path = "/", ui }: { readonly path?: string; readonly ui: ReactNode }) =>
  render({
    router: createTestRouter({ path }),
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={enMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        {ui}
      </IntlProvider>
    ),
  })

const expectPending = (button: HTMLElement): void => {
  expect(button).toHaveAttribute("aria-disabled", "true")
  expect(button.querySelector(".animate-spin")).toBeInTheDocument()
}

const setupForgotPasswordFormMocks = (): void => {
  requestPasswordResetMock.mockReset().mockResolvedValue({ sent: true })
  toastErrorMock.mockReset()
}

beforeEach(() => {
  vi.spyOn(toast, "error").mockImplementation(toastErrorMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const sentDescription =
  (email: string) =>
  (_: string, element: Element | null): boolean =>
    element?.tagName === "P" &&
    matchedText(element.textContent) ===
      matchableText({
        message: pagesAuthForgotPasswordMessages.sent.description,
        values: { address: (chunks) => chunks, email, hours: 1 },
      })

describe("forgot password form", () => {
  it("reports an invalid email only once the visitor leaves the field", async () => {
    setupForgotPasswordFormMocks()
    const user = userEvent.setup({ delay: null })
    renderWithAuthMessages({ ui: <ForgotPasswordForm /> })
    const email = screen.getByLabelText(/email/iu)

    await fill({ field: email, text: "not-an-email", user })

    expect(email).toHaveAttribute("aria-invalid", "false")
    expect(screen.queryByText(authValidationMessages.emailInvalid)).not.toBeInTheDocument()

    await user.tab()

    expect(email).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText(authValidationMessages.emailInvalid)).toHaveAttribute("id", "forgot-password-email-error")
    expect(requestPasswordResetMock).not.toHaveBeenCalled()
  })

  it("fills in the address carried from sign-in", () => {
    setupForgotPasswordFormMocks()
    renderWithAuthMessages({ path: `${ROUTES.AUTH.FORGOT_PASSWORD}?email=${encodeURIComponent(TEST_EMAIL)}`, ui: <ForgotPasswordForm /> })

    expect(screen.getByLabelText(/email/iu)).toHaveValue(TEST_EMAIL)
  })

  it("allows retry after a failed request and replaces the form with a confirmation naming the address", async () => {
    setupForgotPasswordFormMocks()
    requestPasswordResetMock.mockRejectedValueOnce(new Error("Email delivery failed"))
    const user = userEvent.setup({ delay: null })
    renderWithAuthMessages({ ui: <ForgotPasswordForm /> })
    const email = screen.getByLabelText(/email/iu)
    const submit = screen.getByTestId("forgot-password-form-submit-button")

    await fill({ field: email, text: TEST_EMAIL, user })
    await user.click(submit)
    await waitFor(() => {
      expect(toastErrorMock).toHaveBeenCalledOnce()
    })

    expect(email).toBeEnabled()
    expect(submit).toBeEnabled()

    await user.click(submit)

    await expect(screen.findByText(sentDescription(TEST_EMAIL))).resolves.toBeVisible()
    expect(screen.queryByTestId("forgot-password-form-submit-button")).not.toBeInTheDocument()
    expect(requestPasswordResetMock).toHaveBeenCalledTimes(2)
    expect(requestPasswordResetMock).toHaveBeenLastCalledWith(
      { email: TEST_EMAIL, redirectTo: ROUTES.AUTH.RESET_PASSWORD },
      expect.anything(),
    )
  })

  it("keeps the return path in the reset link", async () => {
    setupForgotPasswordFormMocks()
    const user = userEvent.setup({ delay: null })
    renderWithAuthMessages({ path: `${ROUTES.AUTH.FORGOT_PASSWORD}?redirect=%2Fapp%2Flicense`, ui: <ForgotPasswordForm /> })

    await fill({ field: screen.getByLabelText(/email/iu), text: TEST_EMAIL, user })
    await user.click(screen.getByTestId("forgot-password-form-submit-button"))

    await waitFor(() => {
      expect(requestPasswordResetMock).toHaveBeenCalledWith(
        { email: TEST_EMAIL, redirectTo: `${ROUTES.AUTH.RESET_PASSWORD}?redirect=%2Fapp%2Flicense` },
        expect.anything(),
      )
    })
  })
})

describe("the confirmation of the forgot password form", () => {
  it("resends from the confirmation after a countdown, and says so once the form has asked for the hourly number of links", async () => {
    vi.useFakeTimers({ now: FIRST_REQUEST, shouldAdvanceTime: true })
    reportBrowserTimezone(VISITOR_TIMEZONE)
    setupForgotPasswordFormMocks()
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime, delay: null })
    renderWithAuthMessages({ ui: <ForgotPasswordForm /> })

    await fill({ field: screen.getByLabelText(/email/iu), text: TEST_EMAIL, user })
    await user.click(screen.getByTestId("forgot-password-form-submit-button"))

    const resend = await screen.findByRole("button", { name: new RegExp(`^${pagesAuthForgotPasswordMessages.sent.resend}`, "u") })

    expect(screen.getByRole("status")).toHaveTextContent(
      formattedText({ message: resendMessages.sentIfAccount, values: { email: TEST_EMAIL } }),
    )
    expect(resend).toBeDisabled()
    expect(resend).toHaveTextContent("1:00")

    for (let request = 1; request <= RATE_LIMITS.RECIPIENT_EMAILS.max; request++) {
      act(() => {
        vi.advanceTimersByTime(RESEND_COOLDOWN_SECONDS * MILLISECONDS_PER_SECOND)
      })

      expect(resend).toBeEnabled()

      await user.click(resend)
      await waitFor(() => {
        expect(resend).toBeDisabled()
      })
    }

    expect(screen.getByRole("status")).toHaveTextContent(
      `You've asked for ${RATE_LIMITS.RECIPIENT_EMAILS.max} links to this address in the last hour`,
    )
    expect(screen.getByRole("status")).toHaveTextContent(RETRY_TIME)
    expect(requestPasswordResetMock).toHaveBeenCalledTimes(RATE_LIMITS.RECIPIENT_EMAILS.max)
    expect(requestPasswordResetMock).toHaveBeenLastCalledWith(
      { email: TEST_EMAIL, redirectTo: ROUTES.AUTH.RESET_PASSWORD },
      expect.anything(),
    )
  })

  it("goes back to an empty form to use a different email", async () => {
    setupForgotPasswordFormMocks()
    const user = userEvent.setup({ delay: null })
    renderWithAuthMessages({ ui: <ForgotPasswordForm /> })

    await fill({ field: screen.getByLabelText(/email/iu), text: TEST_EMAIL, user })
    await user.click(screen.getByTestId("forgot-password-form-submit-button"))
    await user.click(await screen.findByRole("button", { name: pagesAuthForgotPasswordMessages.sent.useDifferentEmail }))

    expect(screen.getByLabelText(/email/iu)).toHaveValue("")
    expect(screen.getByLabelText(/email/iu)).toHaveAttribute("aria-invalid", "false")
  })

  it("shows progress and ignores repeat submits until the reset email is requested", async () => {
    setupForgotPasswordFormMocks()
    const pending = Promise.withResolvers<Awaited<ReturnType<typeof requestPasswordResetMock>>>()
    requestPasswordResetMock.mockReturnValueOnce(pending.promise)
    const user = userEvent.setup({ delay: null })
    renderWithAuthMessages({ ui: <ForgotPasswordForm /> })
    const submit = screen.getByTestId("forgot-password-form-submit-button")

    await fill({ field: screen.getByLabelText(/email/iu), text: TEST_EMAIL, user })
    await user.click(submit)

    expect(submit).toHaveTextContent(pagesAuthForgotPasswordMessages.form.submitting)

    expectPending(submit)
    await user.click(submit)

    expect(requestPasswordResetMock).toHaveBeenCalledOnce()

    await act(async () => {
      pending.resolve({ sent: true })
      await pending.promise
    })

    await expect(screen.findByText(sentDescription(TEST_EMAIL))).resolves.toBeVisible()
  })
})
