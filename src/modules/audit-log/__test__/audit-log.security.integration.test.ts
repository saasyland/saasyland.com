import { env } from "cloudflare:workers"

import { ADMIN_ERROR_CODES } from "better-auth/client/plugins"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"

import {
  browserHeaders,
  browserRequest,
  postJson,
  promoteToAdmin,
  sessionCookie,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { COUNTRY_HEADER, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { SECURITY_EVENT, SECURITY_OUTCOME, SIGN_IN_METHOD } from "~/src/modules/audit-log/audit-log.constants"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"

import { oauthCallbackPath } from "~/src/lib/auth"

import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import { totpCode } from "~/e2e/fixtures/totp"
import { ROUTES } from "~/src/routes"

const COUNTRY = "PL"
const WRONG_PASSWORD = "NotTheirPass1!"
const WRONG_CODE = "000000"

const loggedEntrySchema = zod.looseObject({ event: zod.string() })

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
})

afterEach(() => {
  vi.restoreAllMocks()
})

const warnings = (): string => JSON.stringify(vi.mocked(console.warn).mock.calls)

const logged = (event: string): readonly unknown[] =>
  vi
    .mocked(console.warn)
    .mock.calls.flatMap(([entry]: readonly unknown[]) => (loggedEntrySchema.safeParse(entry).data?.event === event ? [entry] : []))

const fromPoland = (headers: Headers = browserHeaders()): Headers => {
  const located = new Headers(headers)
  located.set(COUNTRY_HEADER, COUNTRY.toLowerCase())

  return located
}

const freshCookies = (headers: Headers): string =>
  headers
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1).join(""))
    .filter((cookie) => !cookie.endsWith("="))
    .join("; ")

const turnOnTwoFactor = async (userId: string): Promise<void> => {
  const { backupCodes, secret } = await encryptedTestTwoFactor(env.AUTH_SECRET)
  await db.insert(twoFactor).values({ backupCodes, id: crypto.randomUUID(), secret, userId })
  await promoteToAdmin({ userId })
}

const verifyTotp = ({ challenge, code }: { readonly challenge: Headers; readonly code: string }) =>
  auth.handler(
    postJson({
      body: { code },
      browser: { cookie: sessionCookie({ response: challenge }) },
      pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.TWO_FACTOR_VERIFY_TOTP}`,
    }),
  )

describe("the security log", () => {
  it("logs a refused password as a failed email sign-in from the request's country, with neither the address nor the password", async () => {
    const { account } = await signUpAndVerify()

    await expect(
      auth.api.signInEmail({ body: { email: account.email, password: WRONG_PASSWORD }, headers: fromPoland() }),
    ).rejects.toMatchObject({ statusCode: HTTP_STATUS.UNAUTHORIZED })

    expect(logged(SECURITY_EVENT.SIGN_IN)).toStrictEqual([
      {
        country: COUNTRY,
        event: SECURITY_EVENT.SIGN_IN,
        method: SIGN_IN_METHOD.EMAIL,
        outcome: SECURITY_OUTCOME.FAILURE,
        userId: undefined,
      },
    ])
    expect(warnings()).not.toContain(account.email)
    expect(warnings()).not.toContain(WRONG_PASSWORD)
  })

  it("logs a successful email sign-in under the account that signed in, without its password", async () => {
    const { account, userId } = await signUpAndVerify()

    await auth.api.signInEmail({ body: { email: account.email, password: account.password }, headers: fromPoland() })

    expect(logged(SECURITY_EVENT.SIGN_IN)).toStrictEqual([
      { country: COUNTRY, event: SECURITY_EVENT.SIGN_IN, method: SIGN_IN_METHOD.EMAIL, outcome: SECURITY_OUTCOME.SUCCESS, userId },
    ])
    expect(warnings()).not.toContain(account.password)
  })

  it("logs a sign-in that waits for its code as challenged, then a wrong code and a right one", async () => {
    const { account, userId } = await signUpAndVerify()
    await turnOnTwoFactor(userId)

    const { headers: challenge } = await auth.api.signInEmail({
      body: { email: account.email, password: account.password },
      headers: fromPoland(),
      returnHeaders: true,
    })
    await verifyTotp({ challenge, code: WRONG_CODE })
    await verifyTotp({ challenge, code: totpCode({ secret: TEST_TWO_FACTOR_SECRET }) })

    expect(logged(SECURITY_EVENT.SIGN_IN)).toMatchObject([{ outcome: SECURITY_OUTCOME.CHALLENGED, userId: undefined }])
    expect(logged(SECURITY_EVENT.TWO_FACTOR)).toMatchObject([
      { method: SIGN_IN_METHOD.TWO_FACTOR, outcome: SECURITY_OUTCOME.FAILURE, userId: undefined },
      { method: SIGN_IN_METHOD.TWO_FACTOR, outcome: SECURITY_OUTCOME.SUCCESS, userId },
    ])
    expect(warnings()).not.toContain(WRONG_CODE)
  })

  it("logs a GitHub callback that Better Auth sends back with an error as a failed GitHub sign-in", async () => {
    const query = new URLSearchParams({ code: "unknown", state: "forged" })

    await auth.handler(browserRequest({ pathname: `${oauthCallbackPath(AUTH_PROVIDER.GITHUB)}?${query}` }))

    expect(logged(SECURITY_EVENT.SIGN_IN)).toMatchObject([{ method: AUTH_PROVIDER.GITHUB, outcome: SECURITY_OUTCOME.FAILURE }])
  })

  it("logs an admin's action under the admin, and the end of an impersonation under the admin who impersonated", async () => {
    const admin = await signUpAndVerify()
    await promoteToAdmin({ userId: admin.userId })
    const target = await signUpAndVerify()

    await auth.api.banUser({ body: { userId: target.userId }, headers: fromPoland(admin.headers) })
    await expect(auth.api.banUser({ body: { userId: admin.userId }, headers: admin.headers })).rejects.toThrow(
      ADMIN_ERROR_CODES.YOU_CANNOT_BAN_YOURSELF.message,
    )
    await auth.api.unbanUser({ body: { userId: target.userId }, headers: admin.headers })
    const { headers: impersonation } = await auth.api.impersonateUser({
      body: { userId: target.userId },
      headers: admin.headers,
      returnHeaders: true,
    })
    await auth.api.stopImpersonating({ headers: browserHeaders({ cookie: freshCookies(impersonation) }) })
    await flushWaitUntil()

    expect(logged(SECURITY_EVENT.ADMIN_ACTION)).toMatchObject([
      { country: COUNTRY, method: ROUTES.API.AUTH.ADMIN_BAN_USER, outcome: SECURITY_OUTCOME.SUCCESS, userId: admin.userId },
      { method: ROUTES.API.AUTH.ADMIN_BAN_USER, outcome: SECURITY_OUTCOME.FAILURE, userId: admin.userId },
      { method: ROUTES.API.AUTH.ADMIN_UNBAN_USER, outcome: SECURITY_OUTCOME.SUCCESS, userId: admin.userId },
      { method: ROUTES.API.AUTH.ADMIN_IMPERSONATE_USER, outcome: SECURITY_OUTCOME.SUCCESS, userId: admin.userId },
      { method: ROUTES.API.AUTH.ADMIN_STOP_IMPERSONATING, outcome: SECURITY_OUTCOME.SUCCESS, userId: admin.userId },
    ])
  })

  it("logs an admin action that a customer or a signed-out request tries as refused", async () => {
    const customer = await signUpAndVerify()
    const target = await signUpAndVerify()

    await expect(auth.api.banUser({ body: { userId: target.userId }, headers: customer.headers })).rejects.toMatchObject({
      statusCode: HTTP_STATUS.FORBIDDEN,
    })
    await expect(auth.api.banUser({ body: { userId: target.userId }, headers: browserHeaders() })).rejects.toMatchObject({
      statusCode: HTTP_STATUS.UNAUTHORIZED,
    })

    expect(logged(SECURITY_EVENT.ADMIN_ACTION)).toMatchObject([
      { outcome: SECURITY_OUTCOME.REFUSED, userId: customer.userId },
      { outcome: SECURITY_OUTCOME.REFUSED, userId: undefined },
    ])
  })

  it("logs an admin without two-factor authentication whom an admin endpoint refuses", async () => {
    const admin = await signUpAndVerify()
    await promoteToAdmin({ twoFactorEnabled: false, userId: admin.userId })
    const target = await signUpAndVerify()

    await expect(auth.api.banUser({ body: { userId: target.userId }, headers: fromPoland(admin.headers) })).rejects.toMatchObject({
      body: { code: ERROR_CODES.TWO_FACTOR_REQUIRED },
    })

    expect(logged(SECURITY_EVENT.PERMISSION_REFUSED)).toStrictEqual([
      {
        country: COUNTRY,
        event: SECURITY_EVENT.PERMISSION_REFUSED,
        method: ROUTES.API.AUTH.ADMIN_BAN_USER,
        outcome: SECURITY_OUTCOME.REFUSED,
        reason: ERROR_CODES.TWO_FACTOR_REQUIRED,
        userId: admin.userId,
      },
    ])
    expect(logged(SECURITY_EVENT.ADMIN_ACTION)).toStrictEqual([])
  })
})
