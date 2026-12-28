import { env } from "cloudflare:workers"

import { eq, sql } from "drizzle-orm"
import { inspect } from "node:util"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import {
  browserHeaders,
  findUser,
  postJson,
  promoteToAdmin,
  sessionCookie,
  signIn,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"
import type { Testing } from "~/src/modules/_core/types/testing"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { session } from "~/src/modules/session/session.schema"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { extractTotpSecret } from "~/src/modules/two-factor/two-factor.utils"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"

import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import { totpCode } from "~/e2e/fixtures/totp"
import { ROUTES } from "~/src/routes"

const SIGN_IN = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`
const VERIFY_TOTP = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.TWO_FACTOR_VERIFY_TOTP}`
const WRONG_CODE = "000000"
const MANY_SESSIONS = 120
const NEXT_YEAR = new Date(Date.now() + 365 * TIME.MILLISECONDS_PER_DAY)
const SESSION_GUARD = "session_guard"
const D1_OUTAGE = "D1 cannot delete the session"

const cookieOf = (headers: Headers): string => headers.get("cookie") ?? ""

const sessionTokens = async (userId: string): Promise<string[]> => {
  const rows = await db.select({ token: session.token }).from(session).where(eq(session.userId, userId))

  return rows.map(({ token }) => token)
}

const otherTokens = async ({
  headers,
  userId,
}: {
  readonly headers: Headers
  readonly userId: User["select"]["id"]
}): Promise<string[]> => {
  const current = await auth.api.getSession({ headers })
  const tokens = await sessionTokens(userId)

  return tokens.filter((token) => token !== current?.session.token)
}

const storedSession = (headers: Headers) => auth.api.getSession({ headers, query: { disableCookieCache: true } })

const signedInTwice = async () => {
  const account = await signUpAndVerify()
  const elsewhere = await signIn(account.account)

  return { ...account, elsewhere, tokens: await sessionTokens(account.userId) }
}

const authenticatorCode = async ({ headers, password }: { readonly headers: Headers; readonly password: string }): Promise<string> => {
  const { totpURI } = testingZodSchemas.totpSetup.parse(await auth.api.enableTwoFactor({ body: { password }, headers }))

  return totpCode({ secret: extractTotpSecret(totpURI) })
}

const turnOnTwoFactor = async (userId: string): Promise<void> => {
  const { backupCodes, secret } = await encryptedTestTwoFactor(env.AUTH_SECRET)
  await db.insert(twoFactor).values({ backupCodes, id: crypto.randomUUID(), secret, userId })
  await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, userId))
}

const sendPassword = ({
  account: { email, password },
  cookie = "",
}: {
  readonly account: Testing["account"]
  readonly cookie?: string
}): Promise<Response> => auth.handler(postJson({ body: { email, password }, browser: { cookie }, pathname: SIGN_IN }))

const sendCode = ({ body, cookie }: { readonly body: Record<string, unknown>; readonly cookie: string }): Promise<Response> =>
  auth.handler(postJson({ body, browser: { cookie }, pathname: VERIFY_TOTP }))

afterEach(async () => {
  await db.run(sql.raw(`drop trigger if exists ${SESSION_GUARD}`))
})

describe("turning two-factor authentication on", () => {
  it("ends every other session of the account and keeps the browser that turned it on", async () => {
    const { account, elsewhere, headers, tokens, userId } = await signedInTwice()
    const code = await authenticatorCode({ headers, password: account.password })

    const { headers: response } = await auth.api.verifyTOTP({ body: { code }, headers, returnHeaders: true })
    const turnedOn = browserHeaders({ cookie: sessionCookie({ response }) })

    await expect(storedSession(turnedOn)).resolves.toMatchObject({ user: { id: userId, twoFactorEnabled: true } })
    await expect(storedSession(elsewhere)).resolves.toBeNull()

    const remaining = await sessionTokens(userId)

    expect(remaining).toHaveLength(1)
    expect(tokens).not.toStrictEqual(expect.arrayContaining(remaining))
  })

  it("ends more sessions than one query of Better Auth reads or D1 takes as values", async () => {
    const { account, headers, userId } = await signUpAndVerify()
    await Promise.all(
      Array.from({ length: MANY_SESSIONS }, () =>
        db.insert(session).values({ expiresAt: NEXT_YEAR, id: crypto.randomUUID(), token: crypto.randomUUID(), userId }),
      ),
    )
    const code = await authenticatorCode({ headers, password: account.password })

    await auth.api.verifyTOTP({ body: { code }, headers })

    await expect(sessionTokens(userId)).resolves.toHaveLength(1)
  })

  it("keeps the browser signed in and logs the failure when D1 cannot end the other sessions", async () => {
    const { account, elsewhere, headers, userId } = await signedInTwice()
    const code = await authenticatorCode({ headers, password: account.password })
    const [kept = ""] = await otherTokens({ headers, userId })
    const logged = vi.spyOn(console, "error").mockReturnValue()
    await db.run(
      sql.raw(
        `create trigger ${SESSION_GUARD} before delete on session when old.token = '${kept}' begin select raise(abort, '${D1_OUTAGE}'); end`,
      ),
    )

    const response = await sendCode({ body: { code }, cookie: cookieOf(headers) })
    const turnedOn = browserHeaders({ cookie: sessionCookie({ response: response.headers }) })

    expect(response.status).toBe(HTTP.STATUS.OK)
    await expect(storedSession(turnedOn)).resolves.toMatchObject({ user: { id: userId, twoFactorEnabled: true } })
    await expect(storedSession(elsewhere)).resolves.toMatchObject({ user: { id: userId } })
    expect(inspect(logged.mock.calls, { depth: null })).toContain(D1_OUTAGE)
  })

  it("ends nothing when the code is wrong, and two-factor authentication stays off", async () => {
    const { account, elsewhere, headers, tokens, userId } = await signedInTwice()
    await authenticatorCode({ headers, password: account.password })

    const response = await sendCode({ body: { code: WRONG_CODE }, cookie: cookieOf(headers) })

    expect(response.status).toBe(HTTP.STATUS.UNAUTHORIZED)
    await expect(findUser(account.email)).resolves.toMatchObject({ twoFactorEnabled: false })
    await expect(storedSession(elsewhere)).resolves.toMatchObject({ user: { id: userId } })
    await expect(sessionTokens(userId)).resolves.toStrictEqual(tokens)
  })

  it("is refused to an admin who tries it for another account", async () => {
    const admin = await signUpAndVerify()
    await promoteToAdmin({ userId: admin.userId })
    const editor = await signUpAndVerify()
    await db.update(user).set({ role: AUTH.ROLE.EDITOR }).where(eq(user.id, editor.userId))

    const response = await auth.handler(
      postJson({
        body: { data: { twoFactorEnabled: true }, userId: editor.userId },
        browser: { cookie: cookieOf(admin.headers) },
        pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_UPDATE_USER}`,
      }),
    )

    expect(response.status).toBe(HTTP.STATUS.BAD_REQUEST)
    await expect(findUser(editor.account.email)).resolves.toMatchObject({ role: AUTH.ROLE.EDITOR, twoFactorEnabled: false })
  })
})

describe("signing in with a code", () => {
  it("keeps the account's other sessions", async () => {
    const { account, elsewhere, userId } = await signedInTwice()
    await turnOnTwoFactor(userId)

    const challenged = await sendPassword({ account })
    const signedIn = await sendCode({
      body: { code: totpCode({ secret: TEST_TWO_FACTOR_SECRET }) },
      cookie: sessionCookie({ response: challenged.headers }),
    })

    expect(signedIn.status).toBe(HTTP.STATUS.OK)
    await expect(storedSession(elsewhere)).resolves.toMatchObject({ user: { id: userId } })
    await expect(sessionTokens(userId)).resolves.toHaveLength(3)
  })

  it("asks for a code at the next sign-in too, on a browser that Better Auth was asked to trust", async () => {
    const { account, userId } = await signUpAndVerify()
    await turnOnTwoFactor(userId)
    const challenged = await sendPassword({ account })
    const trusted = await sendCode({
      body: { code: totpCode({ secret: TEST_TWO_FACTOR_SECRET }), trustDevice: true },
      cookie: sessionCookie({ response: challenged.headers }),
    })

    expect(trusted.status).toBe(HTTP.STATUS.OK)

    const next = await sendPassword({ account, cookie: sessionCookie({ response: trusted.headers }) })

    await expect(next.json()).resolves.toMatchObject({ twoFactorRedirect: true })
  })
})
