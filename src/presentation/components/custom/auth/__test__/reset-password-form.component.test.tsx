import { act, screen, waitFor } from "@testing-library/react"
import type { UserEvent } from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { resetPasswordMutation } from "~/src/modules/verification/use-cases/reset-password"

import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import authValidationMessages from "~/messages/en-US/auth.validations.json"
import errorsMessages from "~/messages/en-US/errors.json"
import resetPasswordMessages from "~/messages/en-US/pages.auth.reset-password.json"
import { ROUTES } from "~/src/routes"

const PASSWORD = "correct horse battery"
const SAVED = { status: true }
const TOKEN = "reset-token-123"
const { form } = resetPasswordMessages

const renderForm = () => renderPage({ path: `${ROUTES.AUTH.RESET_PASSWORD}?token=${TOKEN}` })

const submitPassword = async ({ text = PASSWORD, user }: { readonly text?: string; readonly user: UserEvent }): Promise<void> => {
  await fill({ field: screen.getByLabelText(form.password), text, user })
  await user.click(screen.getByRole("button", { name: form.submit }))
}

beforeEach(() => {
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(resetPasswordMutation, "mutationFn").mockResolvedValue(SAVED)
})

describe("reset password form", () => {
  it("saves the new password with the reset token and leads to sign in", async () => {
    const { router, user } = await renderForm()

    await submitPassword({ user })

    await waitFor(() => {
      expect(router.state.location.href).toBe(ROUTES.AUTH.SIGN_IN)
    })

    expect(resetPasswordMutation.mutationFn).toHaveBeenCalledWith({ password: PASSWORD, token: TOKEN }, expect.anything())
    expect(toast.success).toHaveBeenCalledWith(form.success, { position: "top-center" })
  })

  it("shows progress and ignores repeat submits until the new password is saved", async () => {
    const answer = Promise.withResolvers<typeof SAVED>()
    vi.spyOn(resetPasswordMutation, "mutationFn").mockReturnValue(answer.promise)
    const { router, user } = await renderForm()

    await submitPassword({ user })
    const submit = present(screen.getByText(form.submitting).closest("button"))

    expect(submit).toHaveAttribute("aria-disabled", "true")

    await user.click(submit)

    expect(resetPasswordMutation.mutationFn).toHaveBeenCalledOnce()
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.RESET_PASSWORD)

    await act(async () => {
      answer.resolve(SAVED)
      await answer.promise
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_IN)
    })
  })

  it("blocks a new password shorter than the minimum length", async () => {
    const { user } = await renderForm()
    const password = screen.getByLabelText(form.password)

    await submitPassword({ text: "a".repeat(AUTH.LIMITS.passwordMinLength - 1), user })

    expect(screen.getAllByLabelText(/password/iu, { selector: "input" })).toStrictEqual([password])
    expect(password).toHaveAttribute("aria-invalid", "true")
    expect(password).toHaveFocus()
    expect(resetPasswordMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("keeps the form when the new password cannot be saved", async () => {
    vi.spyOn(resetPasswordMutation, "mutationFn").mockRejectedValue(new Error("Connection failed"))
    const { router, user } = await renderForm()

    await submitPassword({ user })

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(errorsMessages.codes.INTERNAL_ERROR)
    expect(toast.error).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: form.submit })).not.toHaveAttribute("aria-disabled")
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.RESET_PASSWORD)
  })

  it("offers a new link instead of the form when the link was used or has expired", async () => {
    vi.spyOn(resetPasswordMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.INVALID_TOKEN.code))
    const { user } = await renderForm()

    await submitPassword({ user })

    await expect(screen.findByRole("link", { name: form.requestNewLink })).resolves.toHaveAttribute("href", ROUTES.AUTH.FORGOT_PASSWORD)
    expect(screen.getByText(form.invalidToken)).toBeVisible()
    expect(screen.queryByRole("button", { name: form.submit })).not.toBeInTheDocument()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("shows a new password found in a known data breach on the field", async () => {
    vi.spyOn(resetPasswordMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.PASSWORD_COMPROMISED.code))
    const { user } = await renderForm()

    await submitPassword({ user })

    await expect(screen.findByText(authValidationMessages.passwordCompromised)).resolves.toHaveAttribute(
      "id",
      "reset-password-password-error",
    )
    expect(screen.getByLabelText(form.password)).toHaveFocus()
    expect(toast.error).not.toHaveBeenCalled()
  })
})
