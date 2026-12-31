import { describe, expect, it } from "vite-plus/test"

import { AUTH_TEST_PASSWORD, browserHeaders, signIn, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

const UPDATED_PASSWORD = "UpdatedSecret1!"

describe("auth change password", () => {
  it("changes the password for an authenticated credential user", async () => {
    const { account, headers } = await signUpAndVerify()

    await auth.api.changePassword({
      body: { currentPassword: account.password, newPassword: UPDATED_PASSWORD, revokeOtherSessions: false },
      headers,
    })

    const session = await auth.api.getSession({ headers: await signIn({ email: account.email, password: UPDATED_PASSWORD }) })

    expect(session?.user.email).toBe(account.email)
    await expect(signIn(account)).rejects.toThrow(ERROR_CODES.INVALID_EMAIL_OR_PASSWORD.message)
  })

  it("rejects change-password when the current password is wrong", async () => {
    const { headers } = await signUpAndVerify()

    await expect(
      auth.api.changePassword({
        body: { currentPassword: "WrongPassword1!", newPassword: UPDATED_PASSWORD, revokeOtherSessions: false },
        headers,
      }),
    ).rejects.toThrow(ERROR_CODES.INVALID_PASSWORD.message)
  })

  it("requires an authenticated session", async () => {
    await expect(
      auth.api.changePassword({
        body: { currentPassword: AUTH_TEST_PASSWORD, newPassword: UPDATED_PASSWORD, revokeOtherSessions: false },
        headers: browserHeaders(),
      }),
    ).rejects.toThrow("Unauthorized")
  })
})
