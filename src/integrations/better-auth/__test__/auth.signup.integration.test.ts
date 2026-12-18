import { env } from "cloudflare:workers"

import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { failNextResendDelivery } from "~/src/platform/testing/lib/resend"
import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { postJson, signInUnconfirmed } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { EMAIL_MAX_LENGTH } from "~/src/integrations/better-auth/auth.constraints"
import { AUTH_ERRORS } from "~/src/integrations/better-auth/auth.errors"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { HTTP_STATUS, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ACCOUNT_EMAIL_PURPOSE } from "~/src/modules/account/account.constants"
import { account } from "~/src/modules/account/account.schema"
import { signUpWithPasswordMutation } from "~/src/modules/account/use-cases/sign-up-with-password"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { user } from "~/src/modules/user/user.schema"
import { VERIFICATION_EMAIL_PURPOSE } from "~/src/modules/verification/verification.constants"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { BREACHED_PASSWORD } from "~/e2e/data/accounts"
import { ROUTES } from "~/src/routes"

const ORIGIN = "http://127.0.0.1:3000"
const RESEND_LIMIT = 256
const LATER_PASSWORD = "LaterPassword123!"
const A_MINUTE_MS = 60_000

const signUpResponseSchema = zod.object({ token: zod.null(), user: zod.record(zod.string(), zod.unknown()) })

const createSignUp = () => ({
  callbackURL: "/pl-PL/app",
  email: `signup-${crypto.randomUUID()}@example.test`,
  name: "Test Customer",
  password: "SignupPassword123!",
})

const signUp = async ({
  body,
  cookie = `${I18N.COOKIE_NAME}=de-DE`,
}: {
  readonly body: ReturnType<typeof createSignUp>
  readonly cookie?: string
}) => {
  const request = new Request(`${ORIGIN}/_serverFn/sign-up`, {
    body: JSON.stringify({ data: body }),
    headers: {
      "content-type": "application/json",
      cookie,
      host: "127.0.0.1:3000",
      origin: ORIGIN,
    },
    method: "POST",
  })
  await request.json()
  vi.mocked(getRequest).mockReturnValue(request)
  const result = await executeMutation({ options: signUpWithPasswordMutation, variables: body })
  await flushWaitUntil()

  return result
}

const deliveredVerificationToken = (email: string): string => {
  const verificationLink = zod.string().parse(
    getSentEmails(email)
      .at(-1)
      ?.html.match(/href="(?<url>[^"]+\/auth\/verify-email\?token=[^"]+)"/u)?.groups?.["url"],
  )

  return zod.string().parse(new URL(verificationLink).searchParams.get("token"))
}

const verifyDeliveredEmail = async (email: string) => {
  await auth.api.verifyEmail({ headers: getRequest().headers, query: { token: deliveredVerificationToken(email) } })
}

const aMinuteLater = (): void => {
  vi.useFakeTimers({ now: Date.now() + A_MINUTE_MS, toFake: ["Date"] })
}

const signInStatus = async ({ email, password }: { readonly email: string; readonly password: string }): Promise<number> => {
  const response = await auth.handler(
    postJson({ body: { email, password }, pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}` }),
  )
  await flushWaitUntil()

  return response.status
}

const addGitHubAndTwoFactor = async (userId: string): Promise<void> => {
  const { internalAdapter } = await auth.$context
  await internalAdapter.linkAccount({ accountId: crypto.randomUUID(), providerId: AUTH_PROVIDER.GITHUB, userId })
  await db.insert(twoFactor).values({ backupCodes: "[]", id: crypto.randomUUID(), secret: "earlier-secret", userId })
  await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, userId))
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("production signup verification delivery", () => {
  it("sends a rendered verification email in the sign-up page's locale in the background, whatever the locale cookie says", async () => {
    const body = createSignUp()

    const result = await signUp({ body })

    expect(result.user).toMatchObject({ email: body.email, emailVerified: false })
    const deliveries = getSentEmails(body.email)
    expect(deliveries).toHaveLength(1)
    expect(deliveries[0]).toMatchObject({
      from: env.RESEND_EMAIL_FROM,
      subject: "Potwierdź adres e-mail",
      to: [body.email],
    })
    expect(deliveries[0]?.html).toContain(`${ORIGIN}/pl-PL/auth/verify-email?token=`)
    expect(deliveries[0]?.idempotencyKey).toMatch(new RegExp(`^${VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL}/[0-9a-f]{64}$`, "u"))
    expect(deliveries[0]?.html).toContain('lang="pl-PL"')

    await verifyDeliveredEmail(body.email)
    const verified = await db.select().from(user).where(eq(user.id, result.user.id))
    expect(verified[0]?.emailVerified).toBe(true)
  })

  it.each([
    { callbackURL: "/app", cookie: "pl-PL", path: "" },
    { callbackURL: "/de-DE/app", cookie: "pl-PL", path: "/de-DE" },
    { callbackURL: "/pl-PL/app", cookie: "de-DE", path: "/pl-PL" },
  ])(
    "sends the repeated signup email in the locale of the sign-up page $callbackURL, not the $cookie cookie",
    async ({ callbackURL, cookie, path }) => {
      const body = { ...createSignUp(), callbackURL }
      const first = await signUp({ body, cookie: `${I18N.COOKIE_NAME}=${cookie}` })
      aMinuteLater()

      const repeated = await signUp({ body, cookie: `${I18N.COOKIE_NAME}=${cookie}` })

      expect(repeated.user.email).toBe(body.email)
      expect(repeated.user.id).not.toBe(first.user.id)
      const deliveries = getSentEmails(body.email)
      expect(deliveries).toHaveLength(2)
      expect(deliveries[1]?.html).toContain(`${ORIGIN}${path}/auth/verify-email?token=`)
      const accounts = await db.select().from(user).where(eq(user.email, body.email))
      expect(accounts).toHaveLength(1)
      expect(accounts[0]?.id).toBe(first.user.id)
    },
  )

  it.each([
    { callback: { callbackURL: "/pl-PL/app" }, contentType: "application/json", path: "/pl-PL" },
    { callback: { callbackURL: `${ORIGIN}/pl-PL/app` }, contentType: "application/json", path: "/pl-PL" },
    { callback: {}, contentType: "application/json", path: "" },
    { callback: { callbackURL: "/pl-PL/app" }, contentType: "application/x-www-form-urlencoded", path: "/pl-PL" },
  ])(
    "sends a repeated $contentType sign-up posted straight to Better Auth in the locale of its callback $callback",
    async ({ callback, contentType, path }) => {
      const { email, name, password } = createSignUp()
      const fields = { ...callback, email, name, password }
      const body = contentType === "application/json" ? JSON.stringify(fields) : new URLSearchParams(fields).toString()
      const signUpDirectly = async () => {
        const request = new Request(`${ORIGIN}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_UP_EMAIL}`, {
          body,
          headers: {
            [IP_ADDRESS_HEADER]: "203.0.113.10",
            "content-type": contentType,
            cookie: `${I18N.COOKIE_NAME}=de-DE`,
            origin: ORIGIN,
          },
          method: "POST",
        })
        vi.mocked(getRequest).mockReturnValue(request)
        await auth.handler(request)
        await flushWaitUntil()
      }
      await signUpDirectly()
      aMinuteLater()

      await signUpDirectly()

      const deliveries = getSentEmails(email)
      expect(deliveries).toHaveLength(2)
      expect(deliveries[1]?.html).toContain(`${ORIGIN}${path}/auth/verify-email?token=`)
    },
  )

  it("sends a repeated sign-up called on the server with headers but no request in the default locale", async () => {
    const { email, name, password } = createSignUp()
    const request = new Request(`${ORIGIN}/_serverFn/sign-up`, { headers: { cookie: `${I18N.COOKIE_NAME}=de-DE`, host: "127.0.0.1:3000" } })
    vi.mocked(getRequest).mockReturnValue(request)
    await auth.api.signUpEmail({ body: { email, name, password }, headers: request.headers })
    await flushWaitUntil()
    aMinuteLater()

    await auth.api.signUpEmail({ body: { email, name, password }, headers: request.headers })
    await flushWaitUntil()

    const deliveries = getSentEmails(email)
    expect(deliveries).toHaveLength(2)
    expect(deliveries[1]?.html).toContain(`${ORIGIN}/auth/verify-email?token=`)
  })

  it("recovers a failed initial email delivery when signup is retried and lets the customer verify and sign in", async () => {
    const body = createSignUp()
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {})
    failNextResendDelivery()

    const first = await signUp({ body })

    expect(getSentEmails(body.email)).toHaveLength(0)
    expect(first.user.emailVerified).toBe(false)
    expect(consoleError.mock.calls.flat().some((value) => String(value).includes("Failed to run background task:"))).toBe(true)
    const accounts = await db.select().from(user).where(eq(user.email, body.email))
    expect(accounts).toHaveLength(1)
    expect(accounts[0]?.emailVerified).toBe(false)

    const repeated = await signUp({ body })

    expect(repeated.user.id).not.toBe(first.user.id)
    expect(getSentEmails(body.email)).toHaveLength(1)
    await verifyDeliveredEmail(body.email)
    const session = await auth.api.signInEmail({
      body: { email: body.email, password: body.password },
      headers: getRequest().headers,
    })
    expect(session.token).toBeTypeOf("string")
    expect(session.user).toMatchObject({ email: body.email, emailVerified: true, id: first.user.id })
  })
})

describe("repeated sign-up of an existing account", () => {
  it("keeps the generic signup response and tells an already verified account, in the sign-up page's locale, how to sign in", async () => {
    const body = { ...createSignUp(), callbackURL: "/pl-PL/auth/callback?redirect=%2Fpl-PL%2Fapp%2Fsettings" }
    const first = await signUp({ body })
    await db.update(user).set({ emailVerified: true }).where(eq(user.id, first.user.id))
    aMinuteLater()

    const repeated = await signUp({ body })

    expect(repeated.user).toMatchObject({ email: body.email, emailVerified: false })
    expect(repeated.user.id).not.toBe(first.user.id)
    const deliveries = getSentEmails(body.email)
    expect(deliveries).toHaveLength(2)
    expect(deliveries[1]).toMatchObject({ from: env.RESEND_EMAIL_FROM, subject: "Masz już konto w SaaSy Land", to: [body.email] })
    expect(deliveries[1]?.idempotencyKey).toMatch(new RegExp(`^${ACCOUNT_EMAIL_PURPOSE.EXISTING_ACCOUNT}/[0-9a-f]{64}$`, "u"))
    expect(deliveries[1]?.html).toContain('lang="pl-PL"')
    expect(deliveries[1]?.html).toContain(`href="${ORIGIN}/pl-PL/auth/sign-in?redirect=%2Fpl-PL%2Fapp%2Fsettings"`)
    expect(deliveries[1]?.html).toContain(`href="${ORIGIN}/pl-PL/auth/forgot-password"`)
    expect(deliveries[1]?.html).not.toContain("/auth/verify-email")
  })

  it("answers an existing verified and an existing unverified email like a new one, and signs none of them in", async () => {
    const verified = createSignUp()
    const unverified = createSignUp()
    const verifiedAccount = await signUp({ body: verified })
    await db.update(user).set({ emailVerified: true }).where(eq(user.id, verifiedAccount.user.id))
    await signUp({ body: unverified })
    aMinuteLater()
    const postSignUp = async ({
      client,
      returnType: { callbackURL, email, name, password },
    }: {
      readonly client: number
      readonly returnType: ReturnType<typeof createSignUp>
    }) => {
      const request = new Request(`${ORIGIN}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_UP_EMAIL}`, {
        body: JSON.stringify({ callbackURL, email, name, password }),
        headers: { [IP_ADDRESS_HEADER]: `203.0.113.${String(client)}`, "content-type": "application/json", origin: ORIGIN },
        method: "POST",
      })
      vi.mocked(getRequest).mockReturnValue(request)
      const response = await auth.handler(request)
      await flushWaitUntil()
      const json: unknown = await response.json()

      return { json, setCookie: response.headers.get("set-cookie"), status: response.status }
    }

    const answers = []
    for (const [client, body] of [createSignUp(), verified, unverified].entries()) {
      answers.push(await postSignUp({ client: client + 20, returnType: body }))
    }

    const shapes = answers.map(({ json, setCookie, status }) => ({
      keys: Object.keys(signUpResponseSchema.parse(json).user).toSorted(codeUnitOrder),
      setCookie,
      status,
      token: signUpResponseSchema.parse(json).token,
    }))
    const [created, verifiedShape, unverifiedShape] = shapes
    expect(unverifiedShape).toStrictEqual(verifiedShape)
    expect(created).toStrictEqual(verifiedShape)
    expect(verifiedShape).toMatchObject({ setCookie: null, status: 200, token: null })
    expect(getSentEmails(verified.email).map(({ idempotencyKey }) => idempotencyKey?.split("/")[0])).toStrictEqual([
      VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL,
      ACCOUNT_EMAIL_PURPOSE.EXISTING_ACCOUNT,
    ])
    expect(getSentEmails(unverified.email).map(({ idempotencyKey }) => idempotencyKey?.split("/")[0])).toStrictEqual([
      VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL,
      VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL,
    ])
  })

  it("tells an already verified account at most three times an hour, however often someone signs up with it", async () => {
    const body = createSignUp()
    const first = await signUp({ body })
    await db.update(user).set({ emailVerified: true }).where(eq(user.id, first.user.id))
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {})

    for (let attempt = 0; attempt < 4; attempt++) {
      aMinuteLater()
      await signUp({ body })
    }

    const notices = getSentEmails(body.email).filter(
      ({ idempotencyKey }) => idempotencyKey?.startsWith(`${ACCOUNT_EMAIL_PURPOSE.EXISTING_ACCOUNT}/`) === true,
    )
    expect(notices).toHaveLength(3)
    expect(consoleWarn).toHaveBeenCalledWith("[email] existing account email not sent: the recipient reached the hourly limit")
  })
})

describe("verification email idempotency", () => {
  it("delivers verification to the longest address the sign-up form accepts, within Resend's idempotency key limit", async () => {
    const domain = "@example.test"
    const body = { ...createSignUp(), email: `${"a".repeat(EMAIL_MAX_LENGTH - domain.length)}${domain}` }

    await signUp({ body })

    const deliveries = getSentEmails(body.email)
    expect(deliveries).toHaveLength(1)
    expect(deliveries[0]?.idempotencyKey?.length).toBeLessThanOrEqual(RESEND_LIMIT)
    await verifyDeliveredEmail(body.email)
    const verified = await db.select().from(user).where(eq(user.email, body.email))
    expect(verified[0]?.emailVerified).toBe(true)
  })
})

describe("verification email link", () => {
  it("keeps the sign-up's redirect and locale, and always points at this site's verification page", async () => {
    const body = { ...createSignUp(), callbackURL: "/pl-PL/auth/callback?redirect=%2Fpl-PL%2Fapp%2Fsettings" }

    await signUp({ body })

    expect(getSentEmails(body.email)[0]?.html).toContain(`${ORIGIN}/pl-PL/auth/verify-email?redirect=%2Fpl-PL%2Fapp%2Fsettings&amp;token=`)
  })

  it("links to the verification page in the default locale when Better Auth's link names no callback", async () => {
    const email = `signup-${crypto.randomUUID()}@example.test`
    vi.mocked(getRequest).mockReturnValue(new Request(`${ORIGIN}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_UP_EMAIL}`))

    await auth.options.emailVerification.sendVerificationEmail({
      token: "verification-token",
      url: `${ORIGIN}${ROUTES.API.AUTH.VERIFY_EMAIL}?token=verification-token`,
      user: { createdAt: new Date(), email, emailVerified: false, id: "user-id", name: "Ada Lovelace", updatedAt: new Date() },
    })

    expect(getSentEmails(email)[0]?.html).toContain(`href="${ORIGIN}${ROUTES.AUTH.VERIFY_EMAIL}?token=verification-token"`)
  })
})

describe("verification email limits", () => {
  it("sends at most three verification emails to one address per hour, however often it signs up", async () => {
    const { email, name, password } = createSignUp()
    const request = new Request(`${ORIGIN}/_serverFn/sign-up`, { headers: { host: "127.0.0.1:3000" } })
    vi.mocked(getRequest).mockReturnValue(request)
    const consoleWarn = vi.spyOn(console, "warn").mockImplementation(() => {})

    for (let attempt = 0; attempt < 4; attempt++) {
      const result = await auth.api.signUpEmail({ body: { email, name, password }, headers: request.headers })
      await flushWaitUntil()
      expect(result.user.email).toBe(email)
      aMinuteLater()
    }

    expect(getSentEmails(email)).toHaveLength(3)
    expect(consoleWarn).toHaveBeenCalledWith("[email] verification email not sent: the recipient reached the hourly limit")
  })
})

describe("a sign-up for an address whose account is not confirmed", () => {
  it("starts the registration over, so the earlier registrant's password, session, GitHub link and two-factor stop working", async () => {
    const earlier = await signInUnconfirmed()
    await addGitHubAndTwoFactor(earlier.userId)
    aMinuteLater()

    const later = await signUp({
      body: { ...createSignUp(), email: earlier.account.email, name: "Later Registrant", password: LATER_PASSWORD },
    })

    expect(later.user.id).not.toBe(earlier.userId)
    expect(await auth.api.getSession({ headers: earlier.headers, query: { disableCookieCache: true } })).toBeNull()
    expect(await signInStatus({ email: earlier.account.email, password: earlier.account.password })).toBe(HTTP_STATUS.UNAUTHORIZED)
    expect(await db.select({ providerId: account.providerId }).from(account).where(eq(account.userId, earlier.userId))).toStrictEqual([
      { providerId: AUTH_PROVIDER.CREDENTIAL },
    ])
    expect(await db.select().from(twoFactor).where(eq(twoFactor.userId, earlier.userId))).toStrictEqual([])
    expect(await db.select().from(user).where(eq(user.id, earlier.userId))).toMatchObject([
      { emailVerified: false, name: "Later Registrant", twoFactorEnabled: false },
    ])

    await verifyDeliveredEmail(earlier.account.email)

    const session = await auth.api.signInEmail({
      body: { email: earlier.account.email, password: LATER_PASSWORD },
      headers: getRequest().headers,
    })
    expect(session.user).toMatchObject({ emailVerified: true, id: earlier.userId, name: "Later Registrant" })
  })

  it("refuses the earlier password at once, and the later one waits for the confirmed address", async () => {
    const earlier = createSignUp()
    await signUp({ body: earlier })
    aMinuteLater()

    await signUp({ body: { ...earlier, password: LATER_PASSWORD } })

    expect(await signInStatus({ email: earlier.email, password: earlier.password })).toBe(HTTP_STATUS.UNAUTHORIZED)
    expect(await signInStatus({ email: earlier.email, password: LATER_PASSWORD })).toBe(HTTP_STATUS.FORBIDDEN)
  })

  it("leaves an unconfirmed staff account that an admin created as it is, and still sends its address a link", async () => {
    const staff = createSignUp()
    const { user: created } = await signUp({ body: staff })
    await db.update(user).set({ role: ROLE_CODES.EDITOR }).where(eq(user.id, created.id))
    aMinuteLater()

    await signUp({ body: { ...staff, name: "Someone Else", password: LATER_PASSWORD } })

    expect(await signInStatus({ email: staff.email, password: LATER_PASSWORD })).toBe(HTTP_STATUS.UNAUTHORIZED)
    expect(await signInStatus({ email: staff.email, password: staff.password })).toBe(HTTP_STATUS.FORBIDDEN)
    expect(await db.select({ name: user.name, role: user.role }).from(user).where(eq(user.id, created.id))).toStrictEqual([
      { name: staff.name, role: ROLE_CODES.EDITOR },
    ])
  })

  it("changes nothing when the later password is found in a known data breach", async () => {
    const earlier = createSignUp()
    await signUp({ body: earlier })
    aMinuteLater()

    await expect(signUp({ body: { ...earlier, password: BREACHED_PASSWORD } })).rejects.toThrow(AUTH_ERRORS.PASSWORD_COMPROMISED)

    expect(await signInStatus({ email: earlier.email, password: earlier.password })).toBe(HTTP_STATUS.FORBIDDEN)
  })
})
