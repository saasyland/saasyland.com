import { env } from "cloudflare:workers"

import { describe, expect, it, vi } from "vite-plus/test"

import {
  browserHeaders,
  browserRequest,
  postJson,
  promoteToAdmin,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import type { User } from "~/src/modules/user/user.types"

import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"

import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { githubTestCode } from "~/e2e/data/github"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import { totpCode } from "~/e2e/fixtures/totp"
import { APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const CALLBACK_URL = `/pl-PL${ROUTES.AUTH.CALLBACK}?redirect=${encodeURIComponent(ROUTES.ADMIN.INDEX)}`
const VERIFY_TOTP = "/two-factor/verify-totp"

const cookieJar = ({
  headers,
  jar = new Map<string, string>(),
}: {
  readonly headers: Headers
  readonly jar?: Map<string, string>
}): Map<string, string> => {
  for (const cookie of headers.getSetCookie()) {
    const [pair = "", ...attributes] = cookie.split(";")
    const [name = "", value] = pair.split("=", 2)

    const expired = !value || attributes.some((attribute) => attribute.trim().toLowerCase() === "max-age=0")
    if (expired) {
      jar.delete(name)
    } else {
      jar.set(name, value)
    }
  }

  return jar
}

const cookieHeader = (jar: Map<string, string>): string => [...jar].map(([name, value]) => `${name}=${value}`).join("; ")

const turnOnTwoFactor = async (userId: string): Promise<void> => {
  const { backupCodes, secret } = await encryptedTestTwoFactor(env.AUTH_SECRET)
  await db.insert(twoFactor).values({ backupCodes, id: crypto.randomUUID(), secret, userId })
  await promoteToAdmin({ userId })
}

const signInWithGitHub = async ({
  callbackURL = CALLBACK_URL,
  email,
}: {
  readonly callbackURL?: string
  readonly email: User["select"]["email"]
}) => {
  const started = await auth.handler(
    postJson({
      body: { callbackURL, provider: AUTH.PROVIDER.GITHUB },
      pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_SOCIAL}`,
    }),
  )
  const state = new URL(testingZodSchemas.startedSignIn.parse(await started.json()).url).searchParams.get("state") ?? ""
  const jar = cookieJar({ headers: started.headers })
  const [id = 0] = crypto.getRandomValues(new Uint32Array(1))
  const code = githubTestCode({ email, id, name: "Octo Admin" })
  const query = new URLSearchParams({ code, state })
  const headers = browserHeaders({ cookie: cookieHeader(jar) })
  const callback = await auth.handler(
    browserRequest({ init: { headers }, pathname: `${AUTH.OAUTH.CLIENTS[AUTH.PROVIDER.GITHUB].callbackPath}?${query}` }),
  )
  await flushWaitUntil()

  return { callback, jar: cookieJar({ headers: callback.headers, jar }) }
}

const sessionOf = (jar: Map<string, string>) =>
  auth.api.getSession({ headers: browserHeaders({ cookie: cookieHeader(jar) }), query: { disableCookieCache: true } })

describe("two-factor authentication on GitHub and Google sign-in", () => {
  it("opens no session for an account with two-factor authentication until its code, then keeps the return path", async () => {
    const { account, userId } = await signUpAndVerify()
    await turnOnTwoFactor(userId)

    const { callback, jar } = await signInWithGitHub({ email: account.email })

    expect(callback.status).toBe(HTTP.STATUS.FOUND)
    expect(callback.headers.get("location")).toBe(`/pl-PL${ROUTES.AUTH.TWO_FACTOR}?redirect=${encodeURIComponent(ROUTES.ADMIN.INDEX)}`)
    expect([...jar.keys()].filter((name) => name.includes("session"))).toStrictEqual([])
    expect(jar.has(`${APP_SLUG}.${AUTH.TWO_FACTOR_CHALLENGE.COOKIE}`)).toBe(true)
    await expect(sessionOf(jar)).resolves.toBeNull()

    const verified = await auth.handler(
      postJson({
        body: { code: totpCode({ secret: TEST_TWO_FACTOR_SECRET }) },
        browser: { cookie: cookieHeader(jar) },
        pathname: `${ROUTES.API.AUTH.BASE}${VERIFY_TOTP}`,
      }),
    )

    expect(verified.status).toBe(HTTP.STATUS.OK)
    await expect(sessionOf(cookieJar({ headers: verified.headers, jar }))).resolves.toMatchObject({ user: { id: userId } })
  })

  it("logs the sign-in as waiting for its code, never as a success", async () => {
    const { account, userId } = await signUpAndVerify()
    await turnOnTwoFactor(userId)
    const warning = vi.spyOn(console, "warn").mockReturnValue()
    const success = vi.spyOn(console, "info").mockReturnValue()

    await signInWithGitHub({ email: account.email })

    expect(warning).toHaveBeenCalledWith(
      expect.objectContaining({
        event: LOG_EVENT.SECURITY.SIGN_IN,
        method: AUTH.PROVIDER.GITHUB,
        outcome: AUDIT_LOG.SECURITY_OUTCOME.CHALLENGED,
      }),
    )
    expect(success).not.toHaveBeenCalled()
  })

  it("asks for the code in the default locale when the sign-in started there", async () => {
    const { account, userId } = await signUpAndVerify()
    await turnOnTwoFactor(userId)

    const { callback } = await signInWithGitHub({ callbackURL: ROUTES.AUTH.CALLBACK, email: account.email })

    expect(callback.headers.get("location")).toBe(ROUTES.AUTH.TWO_FACTOR)
  })

  it("refuses a wrong code and opens no session", async () => {
    const { account, userId } = await signUpAndVerify()
    await turnOnTwoFactor(userId)
    const { jar } = await signInWithGitHub({ email: account.email })

    const refused = await auth.handler(
      postJson({ body: { code: "000000" }, browser: { cookie: cookieHeader(jar) }, pathname: `${ROUTES.API.AUTH.BASE}${VERIFY_TOTP}` }),
    )

    expect(refused.status).toBe(HTTP.STATUS.UNAUTHORIZED)
    await expect(sessionOf(cookieJar({ headers: refused.headers, jar }))).resolves.toBeNull()
  })

  it("signs an account without two-factor authentication straight in", async () => {
    const { account, userId } = await signUpAndVerify()

    const { callback, jar } = await signInWithGitHub({ email: account.email })

    expect(callback.headers.get("location")).toBe(CALLBACK_URL)
    await expect(sessionOf(jar)).resolves.toMatchObject({ user: { id: userId } })
  })

  it("refuses a Google ID token, so every Google sign-in goes through the callback", async () => {
    const refused = await auth.handler(
      postJson({
        body: {
          idToken: { token: "any-token" },
          provider: AUTH.PROVIDER.GOOGLE,
        },
        pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_SOCIAL}`,
      }),
    )

    expect(refused.status).toBe(HTTP.STATUS.NOT_FOUND)
    await expect(refused.json()).resolves.toMatchObject({ code: ERROR_CODES.ID_TOKEN_NOT_SUPPORTED.code })
  })
})
