import { act, screen, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { authClient } from "~/src/integrations/better-auth/auth.browser"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitationQuery } from "~/src/modules/invitation/use-cases/get-invitation"

import { renderPage } from "~/src/lib/testing/render/page"

import authOauthMessages from "~/messages/en-US/auth.oauth.json"
import errorsMessages from "~/messages/en-US/errors.json"
import { ROUTES } from "~/src/routes"

const STARTED = { redirect: true, url: "https://github.com/login/oauth" }

const signInSocial = vi.hoisted(() => vi.fn<typeof authClient.signIn.social>())

vi.mock(import("~/src/integrations/better-auth/auth.browser"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    authClient: {
      ...actual.authClient,
      getLastUsedLoginMethod: actual.authClient.getLastUsedLoginMethod,
      signIn: { ...actual.authClient.signIn, social: signInSocial },
    },
  }
})

const providerButton = (provider: string): HTMLElement =>
  screen.getByRole("button", { name: formattedText({ message: authOauthMessages.continueWith, values: { provider } }) })

beforeEach(() => {
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "success").mockReturnValue(0)
  signInSocial.mockResolvedValue(STARTED)
})

describe("OAuth buttons", () => {
  it("offers every provider with the same wording, GitHub first", async () => {
    await renderPage({ path: ROUTES.AUTH.SIGN_IN })

    const names = screen.getAllByRole("button", { name: /^Continue with/u }).map(({ textContent }) => textContent)

    expect(names).toStrictEqual(["Continue with GitHub", "Continue with Google"])
    expect(AUTH.OAUTH.PROVIDERS).toHaveLength(names.length)
  })

  it("marks the provider used last time", async () => {
    vi.spyOn(document, "cookie", "get").mockReturnValue(`${AUTH.LAST_LOGIN_METHOD_COOKIE}=${AUTH.LOGIN_METHOD.GITHUB}`)
    await renderPage({ path: ROUTES.AUTH.SIGN_IN })

    expect(screen.getByText(authOauthMessages.lastUsed).closest("button")).toHaveAccessibleName(/^Continue with GitHub/u)
  })

  it("returns through the auth callback, or to sign-in after a failure, keeping the visitor's locale and return path", async () => {
    const search = new URLSearchParams({ redirect: "/pl-PL/app/settings" }).toString()
    const { user } = await renderPage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: `${ROUTES.AUTH.SIGN_IN}?${search}` })

    await user.click(screen.getByRole("button", { name: /GitHub/u }))

    await waitFor(() => {
      expect(signInSocial).toHaveBeenCalledWith(
        expect.objectContaining({
          callbackURL: `/pl-PL${ROUTES.AUTH.CALLBACK}?${search}`,
          errorCallbackURL: `/pl-PL${ROUTES.AUTH.SIGN_IN}?${search}`,
          provider: AUTH.PROVIDER.GITHUB,
        }),
      )
    })
  })

  it("returns to the invitation it was started from", async () => {
    const token = "a".repeat(INVITATION.TOKEN_LENGTH)
    const path = `${ROUTES.AUTH.INVITE}?token=${token}`
    const { user } = await renderPage({
      path,

      seed: (queryClient) => {
        queryClient.setQueryData(invitationQuery({ token }).queryKey, {
          invitation: { email: "ada@example.test", role: AUTH.ROLE.EDITOR, status: INVITATION.STATUS.PENDING },
        })
      },
    })
    const search = new URLSearchParams({ redirect: path }).toString()

    await user.click(providerButton("GitHub"))

    await waitFor(() => {
      expect(signInSocial).toHaveBeenCalledWith(
        expect.objectContaining({
          callbackURL: `${ROUTES.AUTH.CALLBACK}?${search}`,
          errorCallbackURL: `${ROUTES.AUTH.SIGN_IN}?${search}`,
        }),
      )
    })
  })

  it("shows progress only on the provider being started until the redirect request settles", async () => {
    const answer = Promise.withResolvers<typeof STARTED>()
    signInSocial.mockReturnValueOnce(answer.promise)
    const { user } = await renderPage({ path: ROUTES.AUTH.SIGN_IN })

    await user.click(providerButton("GitHub"))

    expect(providerButton("GitHub")).toHaveAttribute("aria-disabled", "true")
    expect(providerButton("Google")).not.toHaveAttribute("aria-disabled")

    await act(async () => {
      answer.resolve(STARTED)
      await answer.promise
    })

    await waitFor(() => {
      expect(providerButton("GitHub")).not.toHaveAttribute("aria-disabled")
    })
  })

  it("says that the sign-in started once Better Auth answers", async () => {
    const { user } = await renderPage({ path: ROUTES.AUTH.SIGN_IN })

    await user.click(providerButton("GitHub"))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(authOauthMessages.success)
    })
  })

  it("asks the visitor to wait when Better Auth rate-limits the start of OAuth", async () => {
    signInSocial.mockRejectedValueOnce(new AppError(ERROR_CODES.TOO_MANY_REQUESTS))
    const { user } = await renderPage({ path: ROUTES.AUTH.SIGN_IN })

    await user.click(providerButton("GitHub"))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.TOO_MANY_REQUESTS)
    })

    expect(toast.success).not.toHaveBeenCalled()
  })
})
