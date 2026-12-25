import { getRequest } from "@tanstack/react-start/server"
import { ADMIN_ERROR_CODES } from "better-auth/client/plugins"
import { describe, expect, it, vi } from "vite-plus/test"

import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { promoteToAdmin, signIn, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { ACCOUNT_EMAIL_PURPOSE } from "~/src/modules/account/account.constants"

import { ROUTES } from "~/src/routes"

const NEW_PASSWORD = "AdminChosenSecret1!"

const signedInAdmin = async () => {
  const admin = await signUpAndVerify()
  await promoteToAdmin({ userId: admin.userId })

  return admin
}

const passwordNotices = (email: string) =>
  getSentEmails(email).filter(({ idempotencyKey }) => idempotencyKey?.startsWith(`${ACCOUNT_EMAIL_PURPOSE.PASSWORD_CHANGED}/`) === true)

describe("admin password reset", () => {
  it("signs the user out everywhere and emails them the password-changed notice in the default language", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()
    vi.mocked(getRequest).mockReturnValue(
      new Request(`${TEST_APP_URL}/_serverFn/set-user-password`, {
        headers: { referer: `${TEST_APP_URL}/pl-PL${ROUTES.ADMIN.USERS.INDEX}/${target.userId}` },
      }),
    )

    await auth.api.setUserPassword({ body: { newPassword: NEW_PASSWORD, userId: target.userId }, headers: admin.headers })
    await flushWaitUntil()

    await expect(auth.api.getSession({ headers: target.headers })).resolves.toBeNull()
    await expect(auth.api.getSession({ headers: admin.headers })).resolves.toMatchObject({ user: { id: admin.userId } })

    const [notice] = passwordNotices(target.account.email)

    expect(notice?.html).toContain(`lang="${I18N.DEFAULT_LOCALE}"`)
    await expect(signIn({ email: target.account.email, password: NEW_PASSWORD })).resolves.toBeInstanceOf(Headers)
  })

  it("keeps the user's sessions and sends nothing when a customer asks for the reset", async () => {
    const customer = await signUpAndVerify()
    const target = await signUpAndVerify()

    await expect(
      auth.api.setUserPassword({ body: { newPassword: NEW_PASSWORD, userId: target.userId }, headers: customer.headers }),
    ).rejects.toThrow(ADMIN_ERROR_CODES.YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD.message)

    await flushWaitUntil()

    await expect(auth.api.getSession({ headers: target.headers })).resolves.toMatchObject({ user: { id: target.userId } })
    expect(passwordNotices(target.account.email)).toHaveLength(0)
  })

  it("still signs the user out when the notice cannot be sent", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()
    const failure = vi.spyOn(console, "error").mockReturnValue()
    vi.mocked(getRequest).mockImplementation(() => {
      throw new Error("No request")
    })

    await auth.api.setUserPassword({ body: { newPassword: NEW_PASSWORD, userId: target.userId }, headers: admin.headers })
    await flushWaitUntil()

    expect(failure).toHaveBeenCalledWith({ event: LOG_EVENT.AUTH.EMAIL }, expect.any(Error))
    await expect(auth.api.getSession({ headers: target.headers })).resolves.toBeNull()
  })

  it("ends no session when the account is gone by the time its password is set", async () => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()
    const { internalAdapter } = await auth.$context
    const findUserById = internalAdapter.findUserById.bind(internalAdapter)
    vi.spyOn(internalAdapter, "findUserById").mockImplementationOnce(findUserById).mockResolvedValueOnce(null)
    const endSessions = vi.spyOn(internalAdapter, "deleteUserSessions")

    await auth.api.setUserPassword({ body: { newPassword: NEW_PASSWORD, userId: target.userId }, headers: admin.headers })
    await flushWaitUntil()

    expect(endSessions).not.toHaveBeenCalled()
    expect(passwordNotices(target.account.email)).toHaveLength(0)
  })
})
