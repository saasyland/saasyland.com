import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"

import { openBrowser } from "~/src/integrations/better-auth/__test__/fixtures/auth.browser.fixture"
import {
  browserHeaders,
  browserRequest,
  emailLink,
  emailToken,
  findUser,
  promoteToAdmin,
  sessionCookie,
  signUpAndVerify,
  signedInAdmin,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import { session } from "~/src/modules/session/session.schema"
import { confirmAccountDeletionMutation } from "~/src/modules/user/use-cases/confirm-account-deletion"
import { user } from "~/src/modules/user/user.schema"

import { present } from "~/src/lib/testing/lib/present"
import { executeMutation } from "~/src/lib/testing/lib/query"
import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { BREACHED_PASSWORD } from "~/e2e/data/accounts"
import { ROUTES } from "~/src/routes"

const DELETION_CALLBACK = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.DELETE_USER_CALLBACK}`
const NEW_PASSWORD = "ChangedSecret1!x"

const countryOfSession = async (headers: Headers): Promise<string | null | undefined> => {
  const current = await auth.api.getSession({ headers })
  const [row] = await db
    .select({ country: session.country })
    .from(session)
    .where(eq(session.id, current?.session.id ?? ""))

  return row?.country
}

describe("password change notice", () => {
  it("emails the account in the page's language once the password changed", async () => {
    const { account, headers } = await signUpAndVerify()
    vi.mocked(getRequest).mockReturnValue(
      new Request(`${TESTING.APP_URL}/_serverFn/change-password`, {
        headers: { referer: `${TESTING.APP_URL}/pl-PL${ROUTES.APP.SETTINGS.INDEX}` },
      }),
    )

    await auth.api.changePassword({
      body: { currentPassword: account.password, newPassword: NEW_PASSWORD, revokeOtherSessions: true },
      headers,
    })
    await flushWaitUntil()

    const notice = getSentEmails(account.email).at(-1)

    expect(notice?.idempotencyKey?.startsWith(`${ACCOUNT.EMAIL_PURPOSE.PASSWORD_CHANGED}/`)).toBe(true)
    expect(notice?.html).toContain('lang="pl-PL"')
  })

  it("sends nothing when the current password is wrong", async () => {
    const { account, headers } = await signUpAndVerify()
    const sent = getSentEmails(account.email).length

    await expect(
      auth.api.changePassword({
        body: { currentPassword: "WrongSecret1!x", newPassword: NEW_PASSWORD, revokeOtherSessions: true },
        headers,
      }),
    ).rejects.toThrow(ERROR_CODES.INVALID_PASSWORD.message)

    await flushWaitUntil()

    expect(getSentEmails(account.email)).toHaveLength(sent)
  })

  it("keeps the new password when the notice cannot be sent", async () => {
    const { account, headers } = await signUpAndVerify()
    const failure = vi.spyOn(console, "error").mockReturnValue()
    vi.mocked(getRequest).mockImplementation(() => {
      throw new Error("No request")
    })

    await auth.api.changePassword({
      body: { currentPassword: account.password, newPassword: NEW_PASSWORD, revokeOtherSessions: true },
      headers,
    })
    await flushWaitUntil()

    expect(failure).toHaveBeenCalledWith(expect.objectContaining({ event: LOG_EVENT.AUTH.LIBRARY }), expect.any(Error))
  })
})

describe("set password", () => {
  it("refuses a password found in a known data breach", async () => {
    const { headers } = await signUpAndVerify()

    await expect(
      auth.api.setPassword({ body: { newPassword: BREACHED_PASSWORD.padEnd(NEW_PASSWORD.length, "1") }, headers }),
    ).rejects.toThrow(ERROR_CODES.PASSWORD_ALREADY_SET.message)
  })
})

const countryAfterSignIn = async (headers: Headers): Promise<string | null | undefined> => {
  const { account } = await signUpAndVerify()
  const signedIn = await auth.api.signInEmail({
    body: { email: account.email, password: account.password },
    headers,
    returnHeaders: true,
  })

  return countryOfSession(browserHeaders({ cookie: sessionCookie({ response: signedIn.headers }) }))
}

describe("session location", () => {
  it.each([
    { country: "pl", expected: "PL" },
    { country: "T1", expected: null },
  ])("records the country $country that Cloudflare names as $expected", async ({ country, expected }) => {
    const headers = browserHeaders()
    headers.set(HTTP.HEADER.COUNTRY, country)

    await expect(countryAfterSignIn(headers)).resolves.toBe(expected)
  })

  it("records no country when Cloudflare names none", async () => {
    await expect(countryAfterSignIn(browserHeaders())).resolves.toBeNull()
  })
})

const askForDeletion = async ({ account, headers }: Awaited<ReturnType<typeof signUpAndVerify>>): Promise<string> => {
  await auth.api.deleteUser({ body: { callbackURL: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, password: account.password }, headers })
  await flushWaitUntil()

  return emailToken({ path: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, recipient: account.email })
}

const demoteEveryAdmin = async (): Promise<void> => {
  await db.update(user).set({ role: AUTH.DEFAULT_ROLE }).where(eq(user.role, AUTH.ROLE.ADMIN))
}

describe("account deletion", () => {
  it("emails a link to the confirmation page and deletes the account only with its token", async () => {
    const { account, headers } = await signUpAndVerify()

    await auth.api.deleteUser({ body: { callbackURL: `/pl-PL${ROUTES.APP.SETTINGS.DELETE_ACCOUNT}`, password: account.password }, headers })
    await flushWaitUntil()
    const link = emailLink({ path: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, recipient: account.email })

    expect(link.pathname).toBe(`/pl-PL${ROUTES.APP.SETTINGS.DELETE_ACCOUNT}`)

    await expect(auth.api.deleteUser({ body: { token: "not-the-token" }, headers })).rejects.toThrow(ERROR_CODES.INVALID_TOKEN.message)
    await expect(findUser(account.email)).resolves.toMatchObject({ email: account.email })

    await auth.api.deleteUser({ body: { token: present(link.searchParams.get("token")) }, headers })

    await expect(db.select().from(user).where(eq(user.email, account.email))).resolves.toStrictEqual([])
  })

  it("asks for the right password before it sends anything", async () => {
    const { account, headers } = await signUpAndVerify()
    const sent = getSentEmails(account.email).length

    await expect(
      auth.api.deleteUser({ body: { callbackURL: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, password: "WrongSecret1!x" }, headers }),
    ).rejects.toThrow(ERROR_CODES.INVALID_PASSWORD.message)

    await flushWaitUntil()

    expect(getSentEmails(account.email)).toHaveLength(sent)
  })

  it("refuses the only admin, on the confirmation page and on Better Auth's callback, and keeps the account signed in", async () => {
    await demoteEveryAdmin()
    const admin = await signedInAdmin()

    openBrowser(admin.headers)

    await expect(
      executeMutation({ options: confirmAccountDeletionMutation, variables: { token: await askForDeletion(admin) } }),
    ).rejects.toThrow(ERROR_CODES.YOU_CANNOT_REMOVE_YOURSELF.code)

    const search = new URLSearchParams({ token: await askForDeletion(admin) })
    const response = await auth.handler(
      browserRequest({ init: { headers: admin.headers }, pathname: `${DELETION_CALLBACK}?${search.toString()}` }),
    )

    expect(response.status).toBe(HTTP.STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ code: ERROR_CODES.YOU_CANNOT_REMOVE_YOURSELF.code })
    await expect(findUser(admin.account.email)).resolves.toMatchObject({ role: AUTH.ROLE.ADMIN })
    await expect(auth.api.getSession({ headers: admin.headers })).resolves.toMatchObject({ user: { id: admin.userId } })
  })

  it("refuses an admin while there are others, so two who confirm together never leave the site without one", async () => {
    await demoteEveryAdmin()
    const admins = [await signedInAdmin(), await signedInAdmin()]
    const requests = await Promise.all(admins.map(async (admin) => ({ headers: admin.headers, token: await askForDeletion(admin) })))

    await Promise.all(
      requests.map(({ headers, token }) =>
        expect(auth.api.deleteUser({ body: { token }, headers })).rejects.toMatchObject({
          body: { code: ERROR_CODES.YOU_CANNOT_REMOVE_YOURSELF.code },
        }),
      ),
    )

    await expect(db.$count(user, eq(user.role, AUTH.ROLE.ADMIN))).resolves.toBe(admins.length)
  })

  it("refuses a customer who became an admin after asking for the link", async () => {
    const customer = await signUpAndVerify()
    const token = await askForDeletion(customer)
    await promoteToAdmin({ userId: customer.userId })

    await expect(auth.api.deleteUser({ body: { token }, headers: customer.headers })).rejects.toMatchObject({
      body: { code: ERROR_CODES.YOU_CANNOT_REMOVE_YOURSELF.code },
    })
    await expect(findUser(customer.account.email)).resolves.toMatchObject({ role: AUTH.ROLE.ADMIN })
  })

  it("deletes the account of an editor", async () => {
    const editor = await signUpAndVerify()
    await db.update(user).set({ role: AUTH.ROLE.EDITOR }).where(eq(user.id, editor.userId))

    await auth.api.deleteUser({ body: { token: await askForDeletion(editor) }, headers: editor.headers })

    await expect(db.select().from(user).where(eq(user.id, editor.userId))).resolves.toStrictEqual([])
  })
})

describe("connected accounts", () => {
  it("never disconnects the only way an account signs in", async () => {
    const { headers } = await signUpAndVerify()
    const [credential] = await auth.api.listUserAccounts({ headers })

    await expect(auth.api.unlinkAccount({ body: { accountId: present(credential?.id) }, headers })).rejects.toThrow(
      ERROR_CODES.FAILED_TO_UNLINK_LAST_ACCOUNT.message,
    )
  })
})
