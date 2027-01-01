import { act, screen, waitFor } from "@testing-library/react"
import type { UserEvent } from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { signUpWithPasswordMutation } from "~/src/modules/account/use-cases/sign-up-with-password"

import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import authValidationMessages from "~/messages/en-US/auth.validations.json"
import errorsMessages from "~/messages/en-US/errors.json"
import signUpMessages from "~/messages/en-US/pages.auth.sign-up.json"
import { ROUTES } from "~/src/routes"

const EMAIL = "ada@example.test"
const NAME = "Ada Lovelace"
const PASSWORD = "correct horse battery"
const CREATED = { token: "test-token", user: createAuthSessionFixture().user }
const { form } = signUpMessages

const submitSignUp = async (user: UserEvent): Promise<void> => {
  await fill({ field: screen.getByLabelText(form.name), text: NAME, user })
  await fill({ field: screen.getByLabelText(form.email), text: EMAIL, user })
  await fill({ field: screen.getByLabelText(form.password), text: PASSWORD, user })
  await user.click(screen.getByRole("button", { name: form.submit }))
}

beforeEach(() => {
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(signUpWithPasswordMutation, "mutationFn").mockResolvedValue(CREATED)
})

describe("sign up form", () => {
  it("asks only for a name, an email and one password, with the length rule ticking off as the visitor types", async () => {
    const { user } = await renderPage({ path: ROUTES.AUTH.SIGN_UP })
    const password = screen.getByLabelText(form.password)
    const requirement = screen.getByText(authValidationMessages.breachCheck, { exact: false }).closest("#sign-up-password-requirements")

    expect(screen.getAllByLabelText(/password/iu, { selector: "input" })).toStrictEqual([password])
    expect(password).not.toHaveAttribute("placeholder")
    expect(password).toHaveAttribute("aria-describedby", "sign-up-password-error sign-up-password-requirements")

    await fill({ field: password, text: "a".repeat(AUTH.LIMITS.passwordMinLength - 1), user })

    expect(requirement).toHaveTextContent(authValidationMessages.requirementNotMet)
    expect(password).toHaveAttribute("aria-invalid", "false")

    await user.type(password, "a")

    expect(requirement).toHaveTextContent(authValidationMessages.requirementMet)
  })

  it("keeps Continue enabled, and shows every error and focuses the first field when it is pressed early", async () => {
    const { user } = await renderPage({ path: ROUTES.AUTH.SIGN_UP })
    const submit = screen.getByRole("button", { name: form.submit })

    expect(submit).not.toHaveAttribute("aria-disabled")

    await fill({ field: screen.getByLabelText(form.email), text: "not-an-email", user })

    expect(screen.getByLabelText(form.email)).toHaveAttribute("aria-invalid", "false")

    await user.click(submit)

    expect(screen.getByLabelText(form.name)).toHaveFocus()
    expect(screen.getByLabelText(form.name)).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText(authValidationMessages.nameRequired)).toHaveAttribute("id", "sign-up-name-error")
    expect(screen.getByText(authValidationMessages.emailInvalid)).toHaveAttribute("id", "sign-up-email-error")
    expect(screen.getByText(authValidationMessages.passwordRequired)).toHaveAttribute("id", "sign-up-password-error")
    expect(signUpWithPasswordMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("offers the likely address after a misspelt email domain and uses it when the visitor accepts it", async () => {
    const { user } = await renderPage({ path: ROUTES.AUTH.SIGN_UP })
    const email = screen.getByLabelText(form.email)

    await fill({ field: email, text: "ada@gmial.com", user })

    expect(screen.queryByRole("button", { name: "ada@gmail.com" })).not.toBeInTheDocument()

    await user.tab()
    await user.click(screen.getByRole("button", { name: "ada@gmail.com" }))

    expect(email).toHaveValue("ada@gmail.com")
    expect(screen.queryByRole("button", { name: "ada@gmail.com" })).not.toBeInTheDocument()
  })

  it("stays on the form and says so when the account cannot be created", async () => {
    vi.spyOn(signUpWithPasswordMutation, "mutationFn").mockRejectedValue(new Error("Sign up unavailable"))
    const { router, user } = await renderPage({ path: ROUTES.AUTH.SIGN_UP })

    await submitSignUp(user)

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(errorsMessages.codes.INTERNAL_ERROR)
    expect(toast.error).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_UP)
  })

  it("shows a password found in a known data breach on the password field instead of a toast", async () => {
    vi.spyOn(signUpWithPasswordMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.PASSWORD_COMPROMISED.code))
    const { router, user } = await renderPage({ path: ROUTES.AUTH.SIGN_UP })
    const password = screen.getByLabelText(form.password)

    await submitSignUp(user)

    await expect(screen.findByText(authValidationMessages.passwordCompromised)).resolves.toHaveAttribute("id", "sign-up-password-error")
    expect(password).toHaveAttribute("aria-invalid", "true")
    expect(password).toHaveFocus()
    expect(toast.error).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_UP)
  })
})

describe("a created account", () => {
  it("shows progress and ignores repeat submits until the account is created", async () => {
    const answer = Promise.withResolvers<typeof CREATED>()
    vi.spyOn(signUpWithPasswordMutation, "mutationFn").mockReturnValue(answer.promise)
    const { router, user } = await renderPage({ path: ROUTES.AUTH.SIGN_UP })

    await submitSignUp(user)
    const submit = present(screen.getByText(form.submitting).closest("button"))

    expect(submit).toHaveAttribute("aria-disabled", "true")

    await user.click(submit)

    expect(signUpWithPasswordMutation.mutationFn).toHaveBeenCalledOnce()

    await act(async () => {
      answer.resolve(CREATED)
      await answer.promise
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.AUTH.VERIFY_EMAIL)
    })
  })

  it("signs nobody in and leads to the inbox, with the return path in the link that confirms the address", async () => {
    const redirect = ROUTES.APP.SETTINGS.INDEX
    const { router, user } = await renderPage({ path: `${ROUTES.AUTH.SIGN_UP}?redirect=${redirect}` })

    await submitSignUp(user)

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(form.successCheckEmail)
    })

    expect(router.state.location).toMatchObject({ pathname: ROUTES.AUTH.VERIFY_EMAIL, search: { email: EMAIL, redirect } })
    expect(signUpWithPasswordMutation.mutationFn).toHaveBeenCalledWith(
      {
        callbackURL: `${ROUTES.AUTH.CALLBACK}?${new URLSearchParams({ redirect }).toString()}`,
        email: EMAIL,
        name: NAME,
        password: PASSWORD,
      },
      expect.anything(),
    )
  })
})
