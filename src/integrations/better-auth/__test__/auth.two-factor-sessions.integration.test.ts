import { env } from "cloudflare:workers"

import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"

import {
  browserHeaders,
  findUser,
  postJson,
  promoteToAdmin,
  sessionCookie,
  signIn,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { session } from "~/src/modules/session/session.schema"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { extractTotpSecret } from "~/src/modules/two-factor/two-factor.utils"
import { verifyTotpMutation } from "~/src/modules/two-factor/use-cases/verify-totp"
import { user } from "~/src/modules/user/user.schema"

import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import { totpCode } from "~/e2e/fixtures/totp"
import { ROUTES } from "~/src/routes"

const authPath = (path: string): string => `${ROUTES.API.AUTH.BASE}${path}`
const VERIFY_TOTP = authPath(`${ROUTES.API.AUTH.TWO_FACTOR_BASE}verify-totp`)
const WRONG_CODE = "000000"

const totpSetupSchema = zod.object({ totpURI: zod.string() })

const sessionTokens = async (userId: string): Promise<string[]> => {
  const rows = await db.select({ token: session.token }).from(session).where(eq(session.userId, userId))
  return rows.map(({ token }) => token)
}

const signedInTwice = async () => {
  const account = await signUpAndVerify()
  const elsewhere = await signIn(account.account)
  return { ...account, elsewhere, tokens: await sessionTokens(account.userId) }
}

const authenticatorCode = async (headers: Headers, password: string): Promise<string> => {
  const { totpURI } = totpSetupSchema.parse(await auth.api.enableTwoFactor({ body: { password }, headers }))
  return totpCode(extractTotpSecret(totpURI))
}

const storedSession = (headers: Headers) => auth.api.getSession({ headers, query: { disableCookieCache: true } })

describe("turning two-factor authentication on", () => {
  it("ends every other session of the account, sent straight to Better Auth, and keeps the browser that turned it on", async () => {
    const { account, elsewhere, headers, tokens, userId } = await signedInTwice()
    const code = await authenticatorCode(headers, account.password)

    const response = await auth.handler(postJson(VERIFY_TOTP, { code }, { cookie: headers.get("cookie") ?? "" }))

    expect(response.status).toBe(HTTP_STATUS.OK)
    const turnedOn = browserHeaders({ cookie: sessionCookie(response.headers) })
    await expect(storedSession(turnedOn)).resolves.toMatchObject({ user: { id: userId, twoFactorEnabled: true } })
    await expect(storedSession(elsewhere)).resolves.toBeNull()
    const remaining = await sessionTokens(userId)
    expect(remaining).toHaveLength(1)
    expect(tokens).not.toContain(remaining[0])
  })

  it("ends them through the verifyTotp server function as well", async () => {
    const { account, elsewhere, headers, tokens, userId } = await signedInTwice()
    const code = await authenticatorCode(headers, account.password)
    vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn`, { headers, method: "POST" }))

    await executeMutation(verifyTotpMutation, { code })

    await expect(findUser(account.email)).resolves.toMatchObject({ twoFactorEnabled: true })
    await expect(storedSession(elsewhere)).resolves.toBeNull()
    const remaining = await sessionTokens(userId)
    expect(remaining).toHaveLength(1)
    expect(tokens).not.toContain(remaining[0])
  })

  it("ends nothing when the code is wrong, and two-factor authentication stays off", async () => {
    const { account, elsewhere, headers, tokens, userId } = await signedInTwice()
    await authenticatorCode(headers, account.password)

    const response = await auth.handler(postJson(VERIFY_TOTP, { code: WRONG_CODE }, { cookie: headers.get("cookie") ?? "" }))

    expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED)
    await expect(findUser(account.email)).resolves.toMatchObject({ twoFactorEnabled: false })
    await expect(storedSession(elsewhere)).resolves.toMatchObject({ user: { id: userId } })
    await expect(sessionTokens(userId)).resolves.toStrictEqual(tokens)
  })
})

describe("signing in with a code", () => {
  it("keeps the account's other sessions", async () => {
    const { account, elsewhere, userId } = await signedInTwice()
    const { backupCodes, secret } = await encryptedTestTwoFactor(env.AUTH_SECRET)
    await db.insert(twoFactor).values({ backupCodes, id: crypto.randomUUID(), secret, userId })
    await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, userId))

    const challenged = await auth.handler(
      postJson(authPath(ROUTES.API.AUTH.SIGN_IN_EMAIL), { email: account.email, password: account.password }),
    )
    await expect(challenged.json()).resolves.toMatchObject({ twoFactorRedirect: true })
    const signedIn = await auth.handler(
      postJson(VERIFY_TOTP, { code: totpCode(TEST_TWO_FACTOR_SECRET) }, { cookie: sessionCookie(challenged.headers) }),
    )

    expect(signedIn.status).toBe(HTTP_STATUS.OK)
    await expect(storedSession(elsewhere)).resolves.toMatchObject({ user: { id: userId } })
    await expect(sessionTokens(userId)).resolves.toHaveLength(3)
  })
})

describe("another account's two-factor authentication", () => {
  it("is never turned on by an admin, so an editor's sessions keep failing the console's check", async () => {
    const admin = await signUpAndVerify()
    await promoteToAdmin(admin.userId)
    const editor = await signUpAndVerify()
    await db.update(user).set({ role: ROLE_CODES.EDITOR }).where(eq(user.id, editor.userId))

    const response = await auth.handler(
      postJson(
        authPath(ROUTES.API.AUTH.ADMIN_UPDATE_USER),
        { data: { twoFactorEnabled: true }, userId: editor.userId },
        { cookie: admin.headers.get("cookie") ?? "" },
      ),
    )

    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ code: "VALIDATION_ERROR" })
    await expect(findUser(editor.account.email)).resolves.toMatchObject({ role: ROLE_CODES.EDITOR, twoFactorEnabled: false })
  })
})
