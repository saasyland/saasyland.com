import { describe, expect, it, vi } from "vite-plus/test"

import {
  browserHeaders,
  createTestAccount,
  postJson,
  signIn,
  signUp,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"

import { present } from "~/src/lib/testing/lib/present"
import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { ROUTES } from "~/src/routes"

const A_MINUTE_LATER_MS = TIME.MILLISECONDS_PER_MINUTE

describe("auth update user", () => {
  it("updates the signed-in user's name", async () => {
    const { headers } = await signUpAndVerify()

    await auth.api.updateUser({ body: { name: "Updated Name" }, headers })

    const session = await auth.api.getSession({ headers })

    expect(session?.user.name).toBe("Updated Name")
  })

  it("rejects an email change sent straight to update-user", async () => {
    const { headers } = await signUpAndVerify()
    const cookie = present(headers.get("cookie"))

    const response = await auth.handler(
      postJson({
        body: { email: createTestAccount().email },
        browser: { cookie },
        pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.UPDATE_USER}`,
      }),
    )

    expect(response.status).toBe(HTTP.STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ message: ERROR_CODES.EMAIL_CAN_NOT_BE_UPDATED.message })
  })
})

describe("auth send verification email", () => {
  it("resends verification to an unverified user without a session", async () => {
    const { email } = await signUp()
    vi.setSystemTime(Date.now() + A_MINUTE_LATER_MS)

    await auth.api.sendVerificationEmail({ body: { email }, headers: browserHeaders() })
    await flushWaitUntil()

    expect(getSentEmails(email)).toHaveLength(2)
  })

  it("rejects a resend when the signed-in email is already verified", async () => {
    const { account, headers } = await signUpAndVerify()

    await expect(auth.api.sendVerificationEmail({ body: { email: account.email }, headers })).rejects.toThrow(
      ERROR_CODES.EMAIL_ALREADY_VERIFIED.message,
    )
  })
})

describe("auth revoke session", () => {
  it("revokes another active session while keeping the current one", async () => {
    const { account, headers: firstSession } = await signUpAndVerify()
    const secondSession = await signIn(account)
    const sessions = await auth.api.listSessions({ headers: secondSession })
    const current = await auth.api.getSession({ headers: secondSession })
    const other = sessions.find(({ id }) => id !== current?.session.id)

    await auth.api.revokeSession({ body: { token: present(other?.token) }, headers: secondSession })

    await expect(auth.api.listSessions({ headers: secondSession })).resolves.toHaveLength(1)
    await expect(auth.api.getSession({ headers: firstSession })).resolves.toBeNull()
  })
})
