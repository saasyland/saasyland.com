import { type MatcherFunction, act, screen, waitFor } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { formattedText, matchableText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { TIME } from "~/src/modules/_core/constants/time"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { requestPasswordResetMutation } from "~/src/modules/verification/use-cases/request-password-reset"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

import { reportBrowserTimezone } from "~/src/lib/testing/lib/browser-timezone"
import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import authValidationMessages from "~/messages/en-US/auth.validations.json"
import resendMessages from "~/messages/en-US/components.custom.email-link-resend.json"
import forgotPasswordMessages from "~/messages/en-US/pages.auth.forgot-password.json"
import { ROUTES } from "~/src/routes"

const EMAIL = "ada@example.test"
const SENT = { sent: true } as const
const { form, sent } = forgotPasswordMessages

const submitEmail = async (user: UserEvent): Promise<void> => {
  await fill({ field: screen.getByLabelText(form.email), text: EMAIL, user })
  await user.click(screen.getByRole("button", { name: form.submit }))
}

const isSentDescription: MatcherFunction = (_, element) =>
  element?.tagName === "P" &&
  matchedText(element.textContent) ===
    matchableText({ message: sent.description, values: { address: (chunks) => chunks, email: EMAIL, hours: 1 } })

beforeEach(() => {
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(requestPasswordResetMutation, "mutationFn").mockResolvedValue(SENT)
})

describe("forgot password form", () => {
  it("reports an invalid email only once the visitor leaves the field", async () => {
    const { user } = await renderPage({ path: ROUTES.AUTH.FORGOT_PASSWORD })
    const email = screen.getByLabelText(form.email)

    await fill({ field: email, text: "not-an-email", user })

    expect(email).toHaveAttribute("aria-invalid", "false")
    expect(screen.queryByText(authValidationMessages.emailInvalid)).not.toBeInTheDocument()

    await user.tab()

    expect(email).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText(authValidationMessages.emailInvalid)).toHaveAttribute("id", "forgot-password-email-error")
    expect(requestPasswordResetMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("fills in the address carried from sign-in", async () => {
    await renderPage({ path: `${ROUTES.AUTH.FORGOT_PASSWORD}?${new URLSearchParams({ email: EMAIL }).toString()}` })

    expect(screen.getByLabelText(form.email)).toHaveValue(EMAIL)
  })

  it("allows a retry after a failed request and replaces the form with a confirmation naming the address", async () => {
    vi.spyOn(requestPasswordResetMutation, "mutationFn").mockRejectedValueOnce(new Error("Email delivery failed")).mockResolvedValue(SENT)
    const { user } = await renderPage({ path: ROUTES.AUTH.FORGOT_PASSWORD })

    await submitEmail(user)
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledOnce()
    })

    expect(screen.getByLabelText(form.email)).toBeEnabled()

    await user.click(screen.getByRole("button", { name: form.submit }))

    await expect(screen.findByText(isSentDescription)).resolves.toBeVisible()
    expect(screen.queryByRole("button", { name: form.submit })).not.toBeInTheDocument()
    expect(requestPasswordResetMutation.mutationFn).toHaveBeenCalledTimes(2)
    expect(requestPasswordResetMutation.mutationFn).toHaveBeenLastCalledWith(
      { email: EMAIL, redirectTo: ROUTES.AUTH.RESET_PASSWORD },
      expect.anything(),
    )
  })

  it("keeps the return path in the reset link", async () => {
    const search = new URLSearchParams({ redirect: ROUTES.APP.LICENSE }).toString()
    const { user } = await renderPage({ path: `${ROUTES.AUTH.FORGOT_PASSWORD}?${search}` })

    await submitEmail(user)

    await waitFor(() => {
      expect(requestPasswordResetMutation.mutationFn).toHaveBeenCalledWith(
        { email: EMAIL, redirectTo: `${ROUTES.AUTH.RESET_PASSWORD}?${search}` },
        expect.anything(),
      )
    })
  })

  it("shows progress and ignores repeat submits until the reset email is requested", async () => {
    const answer = Promise.withResolvers<typeof SENT>()
    vi.spyOn(requestPasswordResetMutation, "mutationFn").mockReturnValue(answer.promise)
    const { user } = await renderPage({ path: ROUTES.AUTH.FORGOT_PASSWORD })

    await submitEmail(user)
    const submit = present(screen.getByText(form.submitting).closest("button"))

    expect(submit).toHaveAttribute("aria-disabled", "true")

    await user.click(submit)

    expect(requestPasswordResetMutation.mutationFn).toHaveBeenCalledOnce()

    await act(async () => {
      answer.resolve(SENT)
      await answer.promise
    })

    await expect(screen.findByText(isSentDescription)).resolves.toBeVisible()
  })
})

describe("the confirmation of the forgot password form", () => {
  it("resends the link after a countdown, and says so once the form has asked for the hourly number of links", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-19T10:00:00.000Z"), shouldAdvanceTime: true })
    reportBrowserTimezone("Asia/Tokyo")
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime, delay: null })
    await renderPage({ path: ROUTES.AUTH.FORGOT_PASSWORD })

    await submitEmail(user)
    const resend = await screen.findByRole("button", { name: new RegExp(`^${sent.resend}`, "u") })

    expect(screen.getByRole("status")).toHaveTextContent(formattedText({ message: resendMessages.sentIfAccount, values: { email: EMAIL } }))
    expect(resend).toBeDisabled()
    expect(resend).toHaveTextContent("1:00")

    await Array.fromAsync({ length: RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max }, async () => {
      act(() => {
        vi.advanceTimersByTime(VERIFICATION.RESEND.COOLDOWN_SECONDS * TIME.MILLISECONDS_PER_SECOND)
      })

      expect(resend).toBeEnabled()

      await user.click(resend)
      await waitFor(() => {
        expect(resend).toBeDisabled()
      })
    })

    expect(screen.getByRole("status")).toHaveTextContent(
      `You've asked for ${RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max} links to this address in the last hour`,
    )
    expect(screen.getByRole("status")).toHaveTextContent("8:00 PM")
    expect(requestPasswordResetMutation.mutationFn).toHaveBeenCalledTimes(RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max)
  })

  it("goes back to an empty form to use a different email", async () => {
    const { user } = await renderPage({ path: ROUTES.AUTH.FORGOT_PASSWORD })

    await submitEmail(user)
    await user.click(await screen.findByRole("button", { name: sent.useDifferentEmail }))

    expect(screen.getByLabelText(form.email)).toHaveValue("")
    expect(screen.getByLabelText(form.email)).toHaveAttribute("aria-invalid", "false")
  })
})
