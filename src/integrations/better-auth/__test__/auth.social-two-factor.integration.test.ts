import { env } from "cloudflare:workers"

import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"

import {
  browserHeaders,
  browserRequest,
  postJson,
  promoteToAdmin,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH_PROVIDER, TWO_FACTOR_CHALLENGE } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"

import { oauthCallbackPath } from "~/src/lib/auth"

import { TEST_TWO_FACTOR_SECRET } from "~/e2e/data/accounts"
import { githubTestCode } from "~/e2e/data/github"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import { totpCode } from "~/e2e/fixtures/totp"
import { APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const CALLBACK_URL = `/pl-PL${ROUTES.AUTH.CALLBACK}?redirect=${encodeURIComponent(ROUTES.ADMIN.INDEX)}`
const VERIFY_TOTP = "/two-factor/verify-totp"
const GITHUB_ID_BASE = Date.now()

let githubIds = 0

const startedSchema = zod.object({ url: zod.url() })

const cookieJar = (headers: Headers, jar = new Map<string, string>()): Map<string, string> => {
  for (const cookie of headers.getSetCookie()) {
    const [pair = "", ...attributes] = cookie.split(";")
    const [name = "", value = ""] = pair.split("=", 2)

    const expired = value === "" || attributes.some((attribute) => attribute.trim().toLowerCase() === "max-age=0")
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
  await promoteToAdmin(userId)
}

const signInWithGitHub = async (email: string, callbackURL = CALLBACK_URL) => {
  const started = await auth.handler(
    postJson(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_SOCIAL}`, { callbackURL, provider: AUTH_PROVIDER.GITHUB }),
  )
  const state = new URL(startedSchema.parse(await started.json()).url).searchParams.get("state") ?? ""
  const jar = cookieJar(started.headers)
  githubIds += 1
  const code = githubTestCode({ email, id: GITHUB_ID_BASE + githubIds, name: "Octo Admin" })
  const query = new URLSearchParams({ code, state })
  const headers = browserHeaders({ cookie: cookieHeader(jar) })
  const callback = await auth.handler(browserRequest(`${oauthCallbackPath(AUTH_PROVIDER.GITHUB)}?${query}`, { headers }))
  await flushWaitUntil()

  return { callback, jar: cookieJar(callback.headers, jar) }
}

const sessionOf = (jar: Map<string, string>) =>
  auth.api.getSession({ headers: browserHeaders({ cookie: cookieHeader(jar) }), query: { disableCookieCache: true } })

describe("two-factor authentication on GitHub and Google sign-in", () => {
  it("opens no session for an account with two-factor authentication until its code, then keeps the return path", async () => {
    const { account, userId } = await signUpAndVerify()
    await turnOnTwoFactor(userId)

    const { callback, jar } = await signInWithGitHub(account.email)

    expect(callback.status).toBe(HTTP_STATUS.FOUND)
    expect(callback.headers.get("location")).toBe(`/pl-PL${ROUTES.AUTH.TWO_FACTOR}?redirect=${encodeURIComponent(ROUTES.ADMIN.INDEX)}`)
    expect([...jar.keys()].filter((name) => name.includes("session"))).toStrictEqual([])
    expect(jar.has(`${APP_SLUG}.${TWO_FACTOR_CHALLENGE.COOKIE}`)).toBe(true)
    expect(await sessionOf(jar)).toBeNull()

    const verified = await auth.handler(
      postJson(`${ROUTES.API.AUTH.BASE}${VERIFY_TOTP}`, { code: totpCode(TEST_TWO_FACTOR_SECRET) }, { cookie: cookieHeader(jar) }),
    )

    expect(verified.status).toBe(HTTP_STATUS.OK)
    expect(await sessionOf(cookieJar(verified.headers, jar))).toMatchObject({ user: { id: userId } })
  })

  it("asks for the code in the default locale when the sign-in started there", async () => {
    const { account, userId } = await signUpAndVerify()
    await turnOnTwoFactor(userId)

    const { callback } = await signInWithGitHub(account.email, ROUTES.AUTH.CALLBACK)

    expect(callback.headers.get("location")).toBe(ROUTES.AUTH.TWO_FACTOR)
  })

  it("refuses a wrong code and opens no session", async () => {
    const { account, userId } = await signUpAndVerify()
    await turnOnTwoFactor(userId)
    const { jar } = await signInWithGitHub(account.email)

    const refused = await auth.handler(postJson(`${ROUTES.API.AUTH.BASE}${VERIFY_TOTP}`, { code: "000000" }, { cookie: cookieHeader(jar) }))

    expect(refused.status).toBe(HTTP_STATUS.UNAUTHORIZED)
    expect(await sessionOf(cookieJar(refused.headers, jar))).toBeNull()
  })

  it("signs an account without two-factor authentication straight in", async () => {
    const { account, userId } = await signUpAndVerify()

    const { callback, jar } = await signInWithGitHub(account.email)

    expect(callback.headers.get("location")).toBe(CALLBACK_URL)
    expect(await sessionOf(jar)).toMatchObject({ user: { id: userId } })
  })

  it("refuses a Google ID token, so every Google sign-in goes through the callback", async () => {
    const refused = await auth.handler(
      postJson(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_SOCIAL}`, {
        idToken: { token: "any-token" },
        provider: AUTH_PROVIDER.GOOGLE,
      }),
    )

    expect(refused.status).toBe(HTTP_STATUS.NOT_FOUND)
    expect(await refused.json()).toMatchObject({ code: "ID_TOKEN_NOT_SUPPORTED" })
  })
})
