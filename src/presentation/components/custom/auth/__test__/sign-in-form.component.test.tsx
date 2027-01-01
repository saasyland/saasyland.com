import { act, screen, waitFor, within } from "@testing-library/react"
import type { UserEvent } from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import type { authClient } from "~/src/integrations/better-auth/auth.browser"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import authErrorsMessages from "~/messages/en-US/auth.errors.json"
import authFormMessages from "~/messages/en-US/auth.form.json"
import authOauthMessages from "~/messages/en-US/auth.oauth.json"
import authValidationMessages from "~/messages/en-US/auth.validations.json"
import errorsMessages from "~/messages/en-US/errors.json"
import signInMessages from "~/messages/en-US/pages.auth.sign-in.json"
import { ROUTES } from "~/src/routes"

const EMAIL = "ada@example.test"
const PASSWORD = "correct horse battery"
const RETURN_TO = ROUTES.WITHDRAWAL
const SIGNED_IN = { redirect: false, token: "test-token", user: createAuthSessionFixture().user }
const TWO_FACTOR = { ...SIGNED_IN, twoFactorRedirect: true }
const { form } = signInMessages

const signInEmail = vi.hoisted(() => vi.fn<typeof authClient.signIn.email>())

vi.mock(import("~/src/integrations/better-auth/auth.browser"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    authClient: {
      ...actual.authClient,
      getLastUsedLoginMethod: actual.authClient.getLastUsedLoginMethod,
      signIn: { ...actual.authClient.signIn, email: signInEmail },
    },
  }
})

const submitSignIn = async (user: UserEvent): Promise<void> => {
  await fill({ field: screen.getByLabelText(form.email), text: EMAIL, user })
  await fill({ field: screen.getByLabelText(form.password), text: PASSWORD, user })
  await user.click(screen.getByRole("button", { name: form.submit }))
}

beforeEach(() => {
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "success").mockReturnValue(0)
  signInEmail.mockResolvedValue(SIGNED_IN)
})

describe("sign in form", () => {
  it("lets the visitor reveal and hide their password without changing it", async () => {
    const { user } = await renderPage({ path: ROUTES.AUTH.SIGN_IN })
    const password = screen.getByLabelText(form.password)
    await fill({ field: password, text: PASSWORD, user })
    await user.click(screen.getByRole("button", { name: authFormMessages.showPassword }))

    expect(password).toHaveAttribute("type", "text")
    expect(password).toHaveValue(PASSWORD)

    await user.click(screen.getByRole("button", { name: authFormMessages.hidePassword }))

    expect(password).toHaveAttribute("type", "password")
    expect(signInEmail).not.toHaveBeenCalled()
  })

  it("marks email as the method used last time", async () => {
    vi.spyOn(document, "cookie", "get").mockReturnValue(`${AUTH.LAST_LOGIN_METHOD_COOKIE}=${AUTH.LOGIN_METHOD.EMAIL}`)
    await renderPage({ path: ROUTES.AUTH.SIGN_IN })

    expect(screen.getByText(authOauthMessages.lastUsed)).toBeVisible()
  })

  it("carries the typed email and the return path to the forgot-password page", async () => {
    const { user } = await renderPage({ path: `${ROUTES.AUTH.SIGN_IN}?${new URLSearchParams({ redirect: RETURN_TO }).toString()}` })

    await fill({ field: screen.getByLabelText(form.email), text: EMAIL, user })

    expect(screen.getByRole("link", { name: form.forgotPassword })).toHaveAttribute(
      "href",
      `${ROUTES.AUTH.FORGOT_PASSWORD}?${new URLSearchParams({ email: EMAIL, redirect: RETURN_TO }).toString()}`,
    )
  })

  it("blocks a submit with an invalid email", async () => {
    const { user } = await renderPage({ path: ROUTES.AUTH.SIGN_IN })

    await fill({ field: screen.getByLabelText(form.email), text: "not-an-email", user })
    await fill({ field: screen.getByLabelText(form.password), text: PASSWORD, user })
    await user.click(screen.getByRole("button", { name: form.submit }))

    expect(screen.getByLabelText(form.email)).toHaveAttribute("aria-invalid", "true")
    expect(signInEmail).not.toHaveBeenCalled()
  })

  it("explains a missing password and clears the error once one is entered", async () => {
    const { user } = await renderPage({ path: ROUTES.AUTH.SIGN_IN })
    const password = screen.getByLabelText(form.password)

    await fill({ field: screen.getByLabelText(form.email), text: EMAIL, user })
    await user.click(screen.getByRole("button", { name: form.submit }))

    expect(password).toHaveAttribute("aria-invalid", "true")
    expect(password).toHaveAccessibleDescription(authValidationMessages.passwordRequired)
    expect(screen.getByLabelText(form.email)).toHaveAttribute("aria-invalid", "false")
    expect(signInEmail).not.toHaveBeenCalled()

    await fill({ field: password, text: PASSWORD, user })

    expect(password).toHaveAttribute("aria-invalid", "false")
    expect(password).toHaveAccessibleDescription("")
    expect(screen.queryByText(authValidationMessages.passwordRequired)).not.toBeInTheDocument()
  })
})

describe("a refused sign-in", () => {
  it("keeps a wrong password on the page as one short message and points to the password reset beside the field", async () => {
    signInEmail.mockRejectedValueOnce(new AppError(ERROR_CODES.INVALID_EMAIL_OR_PASSWORD))
    const { router, user } = await renderPage({ path: ROUTES.AUTH.SIGN_IN })
    const forgotPassword = screen.getByRole("link", { name: form.forgotPassword })

    expect(forgotPassword).not.toHaveClass("text-foreground")

    await submitSignIn(user)
    const alert = await screen.findByRole("alert")

    expect(alert).toHaveTextContent(authErrorsMessages.INVALID_EMAIL_OR_PASSWORD)
    expect(within(alert).queryByRole("link")).not.toBeInTheDocument()
    expect(within(alert).queryByRole("button")).not.toBeInTheDocument()
    expect(forgotPassword).toHaveClass("text-foreground")
    expect(alert.compareDocumentPosition(screen.getByRole("button", { name: form.submit }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(toast.error).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_IN)
  })

  it("names other refusals without pointing to the password reset, and clears the message on the next attempt", async () => {
    signInEmail.mockRejectedValueOnce(new AppError(ERROR_CODES.TOO_MANY_REQUESTS))
    signInEmail.mockResolvedValueOnce(TWO_FACTOR)
    const { user } = await renderPage({ path: ROUTES.AUTH.SIGN_IN })

    await submitSignIn(user)

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(errorsMessages.codes.TOO_MANY_REQUESTS)
    expect(screen.getByRole("link", { name: form.forgotPassword })).not.toHaveClass("text-foreground")

    await user.click(screen.getByRole("button", { name: form.submit }))

    await waitFor(() => {
      expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    })
  })

  it("reports network failures on the page and lets the customer retry", async () => {
    signInEmail.mockRejectedValueOnce(new Error("Network unavailable"))
    const { router, user } = await renderPage({ path: ROUTES.AUTH.SIGN_IN })

    await submitSignIn(user)

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(errorsMessages.codes.INTERNAL_ERROR)
    expect(screen.getByRole("button", { name: form.submit })).not.toHaveAttribute("aria-disabled")
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_IN)
  })
})

describe("a sign-in with a return path", () => {
  const PAGE = `${ROUTES.AUTH.SIGN_IN}?${new URLSearchParams({ redirect: RETURN_TO }).toString()}`

  it("continues to the return path and says that the visitor is signed in", async () => {
    vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture())
    const { router, user } = await renderPage({ path: PAGE })

    await submitSignIn(user)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(RETURN_TO)
    })

    expect(signInEmail).toHaveBeenCalledWith({ email: EMAIL, password: PASSWORD })
    expect(toast.success).toHaveBeenCalledWith(form.success)
  })

  it("asks for the two-factor code first, without announcing a completed sign-in", async () => {
    signInEmail.mockResolvedValueOnce(TWO_FACTOR)
    const { router, user } = await renderPage({ path: PAGE })

    await submitSignIn(user)

    await waitFor(() => {
      expect(router.state.location).toMatchObject({ pathname: ROUTES.AUTH.TWO_FACTOR, search: { redirect: RETURN_TO } })
    })

    expect(toast.success).not.toHaveBeenCalled()
  })

  it("sends an unconfirmed address to the verify page with the typed email", async () => {
    signInEmail.mockRejectedValueOnce(new AppError(ERROR_CODES.EMAIL_NOT_VERIFIED))
    const { router, user } = await renderPage({ path: PAGE })

    await submitSignIn(user)

    await waitFor(() => {
      expect(router.state.location).toMatchObject({
        pathname: ROUTES.AUTH.VERIFY_EMAIL,
        search: { email: EMAIL, redirect: RETURN_TO, unverified: true },
      })
    })

    expect(toast.error).not.toHaveBeenCalled()
  })

  it("shows progress and ignores repeat submits until the sign-in finishes", async () => {
    const answer = Promise.withResolvers<typeof TWO_FACTOR>()
    signInEmail.mockReturnValueOnce(answer.promise)
    const { router, user } = await renderPage({ path: PAGE })

    await submitSignIn(user)
    const submit = present(screen.getByText(form.submitting).closest("button"))

    expect(submit).toHaveAttribute("aria-disabled", "true")

    await user.click(submit)

    expect(signInEmail).toHaveBeenCalledOnce()

    await act(async () => {
      answer.resolve(TWO_FACTOR)
      await answer.promise
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.AUTH.TWO_FACTOR)
    })
  })
})
