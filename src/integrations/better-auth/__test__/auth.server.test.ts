import { waitUntil } from "cloudflare:workers"

import { eq } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { sessionRecordPlugin } from "~/src/integrations/better-auth/auth.plugins.session-record"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { appHostsForMode, siteOriginForMode } from "~/src/integrations/cloudflare-workers/workers.hosts"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"
import { rateLimit } from "~/src/modules/rate-limit/rate-limit.schema"
import { SESSION } from "~/src/modules/session/session.constants"

import { APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

afterEach(() => {
  vi.resetModules()
})

describe("Cloudflare auth configuration", () => {
  it("keeps sessions in D1 with the lifetimes of SESSION.LIFETIME and serves them from a signed cookie for AUTH.SESSION.COOKIE_CACHE_SECONDS", async () => {
    const { sessionConfig } = await auth.$context

    expect(auth.options.session).toStrictEqual({
      additionalFields: { country: { input: false, required: false, type: "string" } },
      cookieCache: { enabled: true, maxAge: AUTH.SESSION.COOKIE_CACHE_SECONDS },
      expiresIn: SESSION.LIFETIME.IDLE_SECONDS,
      freshAge: SESSION.LIFETIME.FRESH_SECONDS,
      updateAge: SESSION.LIFETIME.REFRESH_SECONDS,
    })
    expect(sessionConfig).toMatchObject({
      expiresIn: SESSION.LIFETIME.IDLE_SECONDS,
      freshAge: SESSION.LIFETIME.FRESH_SECONDS,
      updateAge: SESSION.LIFETIME.REFRESH_SECONDS,
    })
  })

  it("leaves the country of a session created outside a request empty", async () => {
    const createdAt = new Date(0)
    const session = { createdAt, expiresAt: createdAt, id: "session", token: "token", updatedAt: createdAt, userId: "user" }

    const { create } = sessionRecordPlugin().init().options.databaseHooks.session

    await expect(create.before(session, null)).resolves.toStrictEqual({
      data: { ...session, country: undefined },
    })
  })

  it("uses the database adapter without an external secondary store", () => {
    expect(auth.options.database).toBeTypeOf("function")
    expect(auth.options).not.toHaveProperty("secondaryStorage")
  })

  it("rate limits auth endpoints through the atomic D1 store", () => {
    expect(auth.options.rateLimit).toMatchObject({
      customRules: {
        [ROUTES.API.AUTH.GET_SESSION]: false,
        [ROUTES.API.AUTH.SIGN_OUT]: false,
        [ROUTES.API.AUTH.POLAR.WEBHOOKS]: false,
      },
      enabled: true,
    })
    expect(auth.options.rateLimit).not.toHaveProperty("storage")
  })

  it("preserves verification and session revocation on password reset", () => {
    expect(auth.options.emailAndPassword.requireEmailVerification).toBe(true)
    expect(auth.options.emailAndPassword.revokeSessionsOnPasswordReset).toBe(true)
  })

  it("sends a fresh verification link when an unverified account signs in", () => {
    expect(auth.options.emailVerification).toMatchObject({ sendOnSignIn: true, sendOnSignUp: true })
  })

  it("gives verification and reset links the lifetime the emails state", () => {
    expect(auth.options.emailVerification.expiresIn).toBe(AUTH.EMAIL_LINK_LIFETIME_HOURS * TIME.SECONDS_PER_HOUR)
    expect(auth.options.emailAndPassword.resetPasswordTokenExpiresIn).toBe(AUTH.EMAIL_LINK_LIFETIME_HOURS * TIME.SECONDS_PER_HOUR)
  })

  it("retains both OAuth providers and encrypted tokens", () => {
    expect(Object.keys(auth.options.socialProviders)).toStrictEqual([AUTH.PROVIDER.GITHUB, AUTH.PROVIDER.GOOGLE])
    expect(auth.options.account.encryptOAuthTokens).toBe(true)
  })

  it("links accounts only through provider-verified emails", () => {
    expect(auth.options.account.accountLinking).not.toHaveProperty("trustedProviders")
  })

  it("uses only Cloudflare's connecting IP for request attribution", () => {
    expect(auth.options.advanced.ipAddress.ipAddressHeaders).toStrictEqual([HTTP.HEADER.IP_ADDRESS])
  })

  it("generates UUIDv7 identifiers", () => {
    expect(auth.options.advanced.database.generateId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u)
  })

  it("hands background work to the Worker's waitUntil", () => {
    expect(auth.options.advanced.backgroundTasks.handler).toBe(waitUntil)
  })

  it("names cookies after the app, without a prefix in the test build", async () => {
    const { authCookies } = await auth.$context

    expect(auth.options.advanced).toMatchObject(AUTH.COOKIES.LOCAL)
    expect(authCookies.sessionToken.name).toBe(`${APP_SLUG}.session_token`)
  })

  it("trusts only the local hosts in test mode", () => {
    expect(auth.options.baseURL).toStrictEqual({
      allowedHosts: appHostsForMode(ENVIRONMENT.NAME.TEST),
      fallback: siteOriginForMode(ENVIRONMENT.NAME.TEST),
    })
    expect(auth.options.baseURL.allowedHosts.filter((host) => /\*|workers\.dev/u.test(host))).toStrictEqual([])
  })

  it("serves its endpoints under the auth routes' base path", () => {
    expect(auth.options.basePath).toBe(ROUTES.API.AUTH.BASE)
  })

  it("sends API errors to the sign-in page", () => {
    expect(auth.options.onAPIError.errorURL).toBe(ROUTES.AUTH.SIGN_IN)
  })

  it("hashes verification identifiers in D1", () => {
    expect(auth.options.verification).toStrictEqual({ storeIdentifier: "hashed" })
  })

  it("runs every plugin in the order Better Auth applies them", () => {
    expect(auth.options.plugins.map(({ id }) => id)).toStrictEqual([
      "input-policy",
      "write-session",
      "session-record",
      "admin",
      "two-factor",
      "last-login-method",
      "social-two-factor",
      "two-factor-sessions",
      "staff-two-factor",
      "admin-lockout",
      "audit-log",
      "security-log",
      "have-i-been-pwned",
      "repeated-sign-up",
      "password-change",
      "license-retention",
      "polar",
      "verified-customer",
      "tanstack-start-cookies",
    ])
  })

  it("keeps TanStack Start cookies last and runs without multi-session or telemetry", () => {
    expect(auth.options.plugins.at(-1)?.id).toBe("tanstack-start-cookies")
    expect(auth.options.plugins.map((plugin) => plugin.id)).not.toContain("multi-session")
    expect(auth.options).not.toHaveProperty("telemetry")
  })
})

describe("Better Auth rate-limit storage", () => {
  const key = `203.0.113.9|${ROUTES.API.AUTH.SIGN_IN_EMAIL}`
  const rule = { max: 3, window: 10 }
  const { customStorage } = auth.options.rateLimit

  it("admits the rule's maximum, then refuses with the seconds left in the window", async () => {
    vi.setSystemTime(new Date("2026-09-24T10:00:00Z"))
    await Array.fromAsync({ length: rule.max }, () =>
      expect(customStorage.consume(key, rule)).resolves.toStrictEqual({ allowed: true, retryAfter: rule.window }),
    )

    vi.setSystemTime(new Date("2026-09-24T10:00:04Z"))

    await expect(customStorage.consume(key, rule)).resolves.toStrictEqual({ allowed: false, retryAfter: 6 })
  })

  it("stores auth counters under their own prefix", async () => {
    await customStorage.consume(key, rule)

    await expect(
      db
        .select()
        .from(rateLimit)
        .where(eq(rateLimit.key, `auth:${key}`)),
    ).resolves.toHaveLength(1)
  })

  it("refuses requests when the store is unavailable", async () => {
    vi.spyOn(db, "batch").mockRejectedValueOnce(new Error("D1 unavailable"))
    vi.spyOn(console, "error").mockReturnValue()

    await expect(customStorage.consume(key, rule)).resolves.toStrictEqual({ allowed: false, retryAfter: rule.window })
  })
})
