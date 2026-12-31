import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import {
  browserHeaders,
  createTestAccount,
  emailLink,
  signIn,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { ACCOUNT } from "~/src/modules/account/account.constants"

import { failNextResendDelivery } from "~/src/lib/testing/lib/resend"
import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { ROUTES } from "~/src/routes"

const RESET_TOKEN = /\/reset-password\/(?<token>[^/]+)$/u
const NEW_PASSWORD = "NewSecretPass1!"

const requestPasswordReset = async (email: string): Promise<void> => {
  await auth.api.requestPasswordReset({ body: { email, redirectTo: ROUTES.AUTH.RESET_PASSWORD }, headers: browserHeaders() })
  await flushWaitUntil()
}

const resetToken = (email: string): string => {
  const link = emailLink({ path: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.RESET_PASSWORD}/`, recipient: email })

  return RESET_TOKEN.exec(link.pathname)?.groups?.["token"] ?? ""
}

describe("auth password reset", () => {
  it("emails a reset link that returns to the reset page", async () => {
    const { account } = await signUpAndVerify()

    await requestPasswordReset(account.email)

    const link = emailLink({ path: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.RESET_PASSWORD}/`, recipient: account.email })

    expect(link.searchParams.get("callbackURL")).toBe(ROUTES.AUTH.RESET_PASSWORD)
  })

  it("sets the new password with the emailed token and retires the old one", async () => {
    const { account } = await signUpAndVerify()
    await requestPasswordReset(account.email)

    await auth.api.resetPassword({ body: { newPassword: NEW_PASSWORD, token: resetToken(account.email) }, headers: browserHeaders() })

    const session = await auth.api.getSession({ headers: await signIn({ email: account.email, password: NEW_PASSWORD }) })

    expect(session?.user.email).toBe(account.email)
    await expect(signIn(account)).rejects.toThrow(ERROR_CODES.INVALID_EMAIL_OR_PASSWORD.message)
  })

  it("signs out every session of the account once the password is reset", async () => {
    const { account, headers } = await signUpAndVerify()
    await requestPasswordReset(account.email)

    await auth.api.resetPassword({ body: { newPassword: NEW_PASSWORD, token: resetToken(account.email) }, headers: browserHeaders() })

    await expect(auth.api.getSession({ headers })).resolves.toBeNull()
  })

  it("rejects a password reset with an invalid token", async () => {
    await expect(
      auth.api.resetPassword({ body: { newPassword: NEW_PASSWORD, token: "invalid-token" }, headers: browserHeaders() }),
    ).rejects.toThrow(ERROR_CODES.INVALID_TOKEN.message)
  })

  it("answers a reset request for an unknown address without sending anything", async () => {
    const { email } = createTestAccount()

    await requestPasswordReset(email)

    expect(getSentEmails(email)).toStrictEqual([])
  })

  it.each([
    {
      headers: new Headers({ referer: `${TESTING.APP_URL}/pl-PL${ROUTES.AUTH.RESET_PASSWORD}?token=reset` }),
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      page: "is the Polish one",
      signIn: `${TESTING.APP_URL}/pl-PL${ROUTES.AUTH.SIGN_IN}`,
    },
    {
      headers: new Headers(),
      locale: I18N.SUPPORTED_LOCALE.EN_US,
      page: "is not named",
      signIn: `${TESTING.APP_URL}${ROUTES.AUTH.SIGN_IN}`,
    },
  ])("tells the account its password changed, in $locale when the reset page $page", async ({ headers, locale, signIn: signInUrl }) => {
    const { account } = await signUpAndVerify()
    await requestPasswordReset(account.email)
    vi.mocked(getRequest).mockReturnValue(new Request(`${TESTING.APP_URL}/_serverFn/reset-password`, { headers }))

    await auth.api.resetPassword({ body: { newPassword: NEW_PASSWORD, token: resetToken(account.email) }, headers: browserHeaders() })
    await flushWaitUntil()

    const notice = getSentEmails(account.email).at(-1)

    expect(notice?.idempotencyKey?.startsWith(`${ACCOUNT.EMAIL_PURPOSE.PASSWORD_CHANGED}/`)).toBe(true)
    expect(notice?.html).toContain(`lang="${locale}"`)
    expect(notice?.html).toContain(`href="${signInUrl}"`)
  })

  it("keeps the new password when the notice cannot be sent", async () => {
    const { account } = await signUpAndVerify()
    await requestPasswordReset(account.email)
    const consoleError = vi.spyOn(console, "error").mockReturnValue()
    failNextResendDelivery()

    await expect(
      auth.api.resetPassword({ body: { newPassword: NEW_PASSWORD, token: resetToken(account.email) }, headers: browserHeaders() }),
    ).resolves.toStrictEqual({ status: true })

    await flushWaitUntil()

    expect(consoleError).toHaveBeenCalledWith({ event: LOG_EVENT.AUTH.EMAIL }, expect.any(Error))

    const session = await auth.api.getSession({ headers: await signIn({ email: account.email, password: NEW_PASSWORD }) })

    expect(session?.user.email).toBe(account.email)
  })
})
