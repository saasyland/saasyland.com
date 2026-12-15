import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { emailToken, promoteToAdmin, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH_ERRORS, LAST_ADMIN_DELETION } from "~/src/integrations/better-auth/auth.errors"
import { DEFAULT_ROLE_CODE, ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { requestAccountDeletionMutation } from "~/src/modules/user/use-cases/request-account-deletion"
import { USER_EMAIL_PURPOSE } from "~/src/modules/user/user.constants"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const CALLBACK_URL = ROUTES.APP.SETTINGS.DELETE_ACCOUNT

const onlyAdmin = async () => {
  await db.update(user).set({ role: DEFAULT_ROLE_CODE }).where(eq(user.role, ROLE_CODES.ADMIN))
  const admin = await signUpAndVerify()
  await promoteToAdmin(admin.userId)
  return admin
}

const deletionEmails = (email: string) =>
  getSentEmails(email).filter(({ idempotencyKey }) => idempotencyKey?.startsWith(`${USER_EMAIL_PURPOSE.DELETE_ACCOUNT}/`) === true)

const accountExists = async (userId: string): Promise<boolean> => (await db.$count(user, eq(user.id, userId))) === 1

const emailedToken = async (email: string): Promise<string> => {
  await flushWaitUntil()
  return emailToken(email, CALLBACK_URL)
}

describe("deleting the last admin's own account", () => {
  it("is refused when it asks for the emailed link, through the server function as well, and sends no email", async () => {
    const admin = await onlyAdmin()
    vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn`, { headers: admin.headers, method: "POST" }))

    await expect(
      auth.api.deleteUser({ body: { callbackURL: CALLBACK_URL, password: admin.account.password }, headers: admin.headers }),
    ).rejects.toMatchObject({ body: { code: LAST_ADMIN_DELETION.code } })
    await expect(
      executeMutation(requestAccountDeletionMutation, { callbackURL: CALLBACK_URL, password: admin.account.password }),
    ).rejects.toMatchObject({ code: ERROR_CODES.AUTH_API_ERROR, message: AUTH_ERRORS[LAST_ADMIN_DELETION.code] })

    await flushWaitUntil()
    expect(deletionEmails(admin.account.email)).toStrictEqual([])
    await expect(accountExists(admin.userId)).resolves.toBe(true)
  })

  it("is refused at the emailed link once the other admin is gone, by token and through the callback", async () => {
    const other = await onlyAdmin()
    const admin = await signUpAndVerify()
    await promoteToAdmin(admin.userId)
    await auth.api.deleteUser({ body: { callbackURL: CALLBACK_URL, password: admin.account.password }, headers: admin.headers })
    const token = await emailedToken(admin.account.email)
    await db.update(user).set({ role: DEFAULT_ROLE_CODE }).where(eq(user.id, other.userId))

    await expect(auth.api.deleteUser({ body: { token }, headers: admin.headers })).rejects.toMatchObject({
      body: { code: LAST_ADMIN_DELETION.code },
    })
    const callback = new URL(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.DELETE_USER_CALLBACK}`, TEST_APP_URL)
    callback.searchParams.set("token", token)
    await auth.handler(new Request(callback, { headers: admin.headers }))

    await expect(accountExists(admin.userId)).resolves.toBe(true)
  })

  it("goes ahead while another admin remains, and for a customer", async () => {
    await onlyAdmin()
    const admin = await signUpAndVerify()
    await promoteToAdmin(admin.userId)
    const customer = await signUpAndVerify()

    for (const account of [admin, customer]) {
      await auth.api.deleteUser({ body: { callbackURL: CALLBACK_URL, password: account.account.password }, headers: account.headers })
      const token = await emailedToken(account.account.email)
      await auth.api.deleteUser({ body: { token }, headers: account.headers })
    }

    await expect(accountExists(admin.userId)).resolves.toBe(false)
    await expect(accountExists(customer.userId)).resolves.toBe(false)
  })
})
