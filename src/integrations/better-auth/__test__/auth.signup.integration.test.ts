import { env } from "cloudflare:workers"

import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { failNextResendDelivery } from "~/src/platform/testing/lib/resend"
import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { postJson, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { AUTH_PROVIDER, EMAIL_MAX_LENGTH } from "~/src/integrations/better-auth/auth.constants"
import { AUTH_ERRORS } from "~/src/integrations/better-auth/auth.errors"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { HTTP_STATUS, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { ACCOUNT_EMAIL_PURPOSE } from "~/src/modules/account/account.constants"
import { account } from "~/src/modules/account/account.schema"
import { signUpWithPasswordMutation } from "~/src/modules/account/use-cases/sign-up-with-password"
import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { license } from "~/src/modules/license/license.schema"
import { orderRow } from "~/src/modules/order/__test__/fixtures/order"
import { order } from "~/src/modules/order/order.schema"
import { subscriptionRow } from "~/src/modules/subscription/__test__/fixtures/subscription"
import { subscription } from "~/src/modules/subscription/subscription.schema"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { user } from "~/src/modules/user/user.schema"
import { VERIFICATION_EMAIL_PURPOSE } from "~/src/modules/verification/verification.constants"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { BREACHED_PASSWORD } from "~/e2e/data/accounts"
import { ROUTES } from "~/src/routes"

const ORIGIN = "http://127.0.0.1:3000"
const RESEND_LIMIT = 256
const LATER_PASSWORD = "LaterPassword123!"
const LATER_NAME = "Later Registrant"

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

const newestEmail = (email: string) => {
  const [newest] = getSentEmails(email).toReversed()

  return newest
}

const sentPurposes = (email: string) =>
  getSentEmails(email)
    .map(({ idempotencyKey }) => idempotencyKey?.split("/") ?? [])
    .map(([purpose]) => purpose)

const deliveredVerificationToken = (email: string): string => {
  const verificationLink = zod
    .string()
    .parse(newestEmail(email)?.html.match(/href="(?<url>[^"]+\/auth\/verify-email\?token=[^"]+)"/u)?.groups?.["url"])

  return zod.string().parse(new URL(verificationLink).searchParams.get("token"))
}

const openVerificationLink = async (token: string) => {
  await auth.api.verifyEmail({ headers: getRequest().headers, query: { token } })
}

const verifyDeliveredEmail = async (email: string) => {
  await openVerificationLink(deliveredVerificationToken(email))
}

const firstLinkToken = ({ email, purpose }: { readonly email: string; readonly purpose: string }): string => {
  const html = getSentEmails(email).find(({ idempotencyKey }) => idempotencyKey?.startsWith(`${purpose}/`) === true)?.html
  const link = zod.string().parse(html?.match(/href="(?<url>[^"]+\/auth\/verify-email\?token=[^"]+)"/u)?.groups?.["url"])

  return zod.string().parse(new URL(link.replaceAll("&amp;", "&")).searchParams.get("token"))
}

const asJson = (fields: Readonly<Record<string, string>>): string => JSON.stringify(fields)

const asForm = (fields: Readonly<Record<string, string>>): string => new URLSearchParams(fields).toString()

const aMinuteLater = (): void => {
  vi.useFakeTimers({ now: Date.now() + MILLISECONDS_PER_MINUTE, toFake: ["Date"] })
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

    const [verificationEmail] = deliveries

    expect(verificationEmail).toMatchObject({
      from: env.RESEND_EMAIL_FROM,
      subject: "Potwierdź adres e-mail",
      to: [body.email],
    })
    expect(verificationEmail?.html).toContain(`${ORIGIN}/pl-PL/auth/verify-email?token=`)
    expect(verificationEmail?.idempotencyKey).toMatch(new RegExp(`^${VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL}/[0-9a-f]{64}$`, "u"))
    expect(verificationEmail?.html).toContain('lang="pl-PL"')

    await verifyDeliveredEmail(body.email)
    const [verified] = await db.select().from(user).where(eq(user.id, result.user.id))

    expect(verified?.emailVerified).toBe(true)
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

      const [, repeatEmail] = deliveries

      expect(repeatEmail?.html).toContain(`${ORIGIN}${path}/auth/verify-email?token=`)

      const accounts = await db.select().from(user).where(eq(user.email, body.email))

      expect(accounts).toHaveLength(1)

      const [storedUser] = accounts

      expect(storedUser?.id).toBe(first.user.id)
    },
  )

  it.each([
    { callback: { callbackURL: "/pl-PL/app" }, contentType: "application/json", encode: asJson, path: "/pl-PL" },
    { callback: { callbackURL: `${ORIGIN}/pl-PL/app` }, contentType: "application/json", encode: asJson, path: "/pl-PL" },
    { callback: {}, contentType: "application/json", encode: asJson, path: "" },
    { callback: { callbackURL: "/pl-PL/app" }, contentType: "application/x-www-form-urlencoded", encode: asForm, path: "/pl-PL" },
  ])(
    "sends a repeated $contentType sign-up posted straight to Better Auth, for a confirmed and an unconfirmed account, in the locale of its callback $callback",
    async ({ callback, contentType, encode, path }) => {
      const signUpDirectly = async ({ client, email }: { readonly client: string; readonly email: string }) => {
        const { name, password } = createSignUp()
        const request = new Request(`${ORIGIN}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_UP_EMAIL}`, {
          body: encode({ ...callback, email, name, password }),
          headers: { [IP_ADDRESS_HEADER]: client, "content-type": contentType, cookie: `${I18N.COOKIE_NAME}=de-DE`, origin: ORIGIN },
          method: "POST",
        })
        vi.mocked(getRequest).mockReturnValue(request)
        await auth.handler(request)
        await flushWaitUntil()
      }
      const unconfirmed = { client: "203.0.113.10", email: createSignUp().email }
      const confirmed = { client: "203.0.113.11", email: createSignUp().email }
      await signUpDirectly(unconfirmed)
      await signUpDirectly(confirmed)
      await db.update(user).set({ emailVerified: true }).where(eq(user.email, confirmed.email))
      aMinuteLater()

      await signUpDirectly(unconfirmed)
      await signUpDirectly(confirmed)

      expect(getSentEmails(unconfirmed.email)).toHaveLength(2)
      expect(newestEmail(unconfirmed.email)?.html).toContain(`${ORIGIN}${path}/auth/verify-email?token=`)
      expect(getSentEmails(confirmed.email)).toHaveLength(2)
      expect(newestEmail(confirmed.email)?.html).toContain(`href="${ORIGIN}${path}/auth/sign-in"`)
    },
  )
})

describe("signup verification without a request, and after a failed delivery", () => {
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

    const [, repeatEmail] = deliveries

    expect(repeatEmail?.html).toContain(`${ORIGIN}/auth/verify-email?token=`)
  })

  it("tells a confirmed account about a sign-up called on the server with headers but no request, in the default locale", async () => {
    const { email, name, password } = createSignUp()
    const request = new Request(`${ORIGIN}/_serverFn/sign-up`, { headers: { cookie: `${I18N.COOKIE_NAME}=de-DE`, host: "127.0.0.1:3000" } })
    vi.mocked(getRequest).mockReturnValue(request)
    const created = await auth.api.signUpEmail({ body: { email, name, password }, headers: request.headers })
    await flushWaitUntil()
    await db.update(user).set({ emailVerified: true }).where(eq(user.id, created.user.id))
    aMinuteLater()

    await auth.api.signUpEmail({ body: { email, name, password }, headers: request.headers })
    await flushWaitUntil()

    const deliveries = getSentEmails(email)

    expect(sentPurposes(email)).toStrictEqual([VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL, ACCOUNT_EMAIL_PURPOSE.EXISTING_ACCOUNT])

    const [, existingAccountNotice] = deliveries

    expect(existingAccountNotice?.html).toContain(`href="${ORIGIN}/auth/sign-in"`)
  })

  it("recovers a failed initial email delivery when signup is retried and lets the customer verify and sign in", async () => {
    const body = createSignUp()
    const consoleError = vi.spyOn(console, "error").mockReturnValue()
    failNextResendDelivery()

    const first = await signUp({ body })

    expect(getSentEmails(body.email)).toHaveLength(0)
    expect(first.user.emailVerified).toBe(false)
    expect(consoleError.mock.calls.flat().map(String)).toContainEqual(expect.stringContaining("Failed to run background task:"))

    const accounts = await db.select().from(user).where(eq(user.email, body.email))

    expect(accounts).toHaveLength(1)

    const [storedUser] = accounts

    expect(storedUser?.emailVerified).toBe(false)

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

    const [, existingAccountNotice] = deliveries

    expect(existingAccountNotice).toMatchObject({ from: env.RESEND_EMAIL_FROM, subject: "Masz już konto w SaaSy Land", to: [body.email] })
    expect(existingAccountNotice?.idempotencyKey).toMatch(new RegExp(`^${ACCOUNT_EMAIL_PURPOSE.EXISTING_ACCOUNT}/[0-9a-f]{64}$`, "u"))
    expect(existingAccountNotice?.html).toContain('lang="pl-PL"')
    expect(existingAccountNotice?.html).toContain(`href="${ORIGIN}/pl-PL/auth/sign-in?redirect=%2Fpl-PL%2Fapp%2Fsettings"`)
    expect(existingAccountNotice?.html).toContain(`href="${ORIGIN}/pl-PL/auth/forgot-password"`)
    expect(existingAccountNotice?.html).not.toContain("/auth/verify-email")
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
    expect(verifiedShape).toMatchObject({ setCookie: null, status: HTTP_STATUS.OK, token: null })
    expect(sentPurposes(verified.email)).toStrictEqual([VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL, ACCOUNT_EMAIL_PURPOSE.EXISTING_ACCOUNT])
    expect(sentPurposes(unverified.email)).toStrictEqual([
      VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL,
      VERIFICATION_EMAIL_PURPOSE.REPEATED_SIGN_UP,
    ])
  })

  it("tells an already verified account at most three times an hour, however often someone signs up with it", async () => {
    const body = createSignUp()
    const first = await signUp({ body })
    await db.update(user).set({ emailVerified: true }).where(eq(user.id, first.user.id))
    const consoleWarn = vi.spyOn(console, "warn").mockReturnValue()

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

    const [verificationEmail] = deliveries

    expect(verificationEmail?.idempotencyKey?.length).toBeLessThanOrEqual(RESEND_LIMIT)

    await verifyDeliveredEmail(body.email)
    const [verified] = await db.select().from(user).where(eq(user.email, body.email))

    expect(verified?.emailVerified).toBe(true)
  })
})

describe("verification email link", () => {
  it("keeps the sign-up's redirect and locale, and always points at this site's verification page", async () => {
    const body = { ...createSignUp(), callbackURL: "/pl-PL/auth/callback?redirect=%2Fpl-PL%2Fapp%2Fsettings" }

    await signUp({ body })

    const [verificationEmail] = getSentEmails(body.email)

    expect(verificationEmail?.html).toContain(`${ORIGIN}/pl-PL/auth/verify-email?redirect=%2Fpl-PL%2Fapp%2Fsettings&amp;token=`)
  })

  it("links to the verification page in the default locale when Better Auth's link names no callback", async () => {
    const email = `signup-${crypto.randomUUID()}@example.test`
    vi.mocked(getRequest).mockReturnValue(new Request(`${ORIGIN}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_UP_EMAIL}`))

    await auth.options.emailVerification.sendVerificationEmail({
      token: "verification-token",
      url: `${ORIGIN}${ROUTES.API.AUTH.VERIFY_EMAIL}?token=verification-token`,
      user: { createdAt: new Date(), email, emailVerified: false, id: "user-id", name: "Ada Lovelace", updatedAt: new Date() },
    })

    const [verificationEmail] = getSentEmails(email)

    expect(verificationEmail?.html).toContain(`href="${ORIGIN}${ROUTES.AUTH.VERIFY_EMAIL}?token=verification-token"`)
  })
})

describe("verification email limits", () => {
  it("sends at most three verification emails to one address per hour, however often it signs up", async () => {
    const { email, name, password } = createSignUp()
    const request = new Request(`${ORIGIN}/_serverFn/sign-up`, { headers: { host: "127.0.0.1:3000" } })
    vi.mocked(getRequest).mockReturnValue(request)
    const consoleWarn = vi.spyOn(console, "warn").mockReturnValue()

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

const signUpTwice = async () => {
  const earlier = createSignUp()
  const { user: created } = await signUp({ body: earlier })
  aMinuteLater()
  await signUp({ body: { ...earlier, name: LATER_NAME, password: LATER_PASSWORD } })

  return { earlier, userId: created.id }
}

describe("a sign-up for an address whose account is not confirmed", () => {
  it("changes nothing at the later sign-up and mails the address a link that carries the later password", async () => {
    const { earlier, userId } = await signUpTwice()

    const notice = newestEmail(earlier.email)

    expect(notice).toMatchObject({ subject: "Ktoś ponownie zarejestrował się z Twoim adresem e-mail", to: [earlier.email] })
    expect(notice?.idempotencyKey).toMatch(new RegExp(`^${VERIFICATION_EMAIL_PURPOSE.REPEATED_SIGN_UP}/[0-9a-f]{64}$`, "u"))
    expect(notice?.html).toContain(`${ORIGIN}/pl-PL/auth/verify-email?token=`)
    await expect(
      db.select({ emailVerified: user.emailVerified, name: user.name }).from(user).where(eq(user.id, userId)),
    ).resolves.toStrictEqual([{ emailVerified: false, name: earlier.name }])
    await expect(signInStatus({ email: earlier.email, password: LATER_PASSWORD })).resolves.toBe(HTTP_STATUS.UNAUTHORIZED)
    await expect(signInStatus({ email: earlier.email, password: earlier.password })).resolves.toBe(HTTP_STATUS.FORBIDDEN)
  })

  it("confirms the earlier sign-up's password with the earlier link, never the later one's", async () => {
    const { earlier, userId } = await signUpTwice()

    await openVerificationLink(firstLinkToken({ email: earlier.email, purpose: VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL }))

    await expect(signInStatus({ email: earlier.email, password: LATER_PASSWORD })).resolves.toBe(HTTP_STATUS.UNAUTHORIZED)
    await expect(signInStatus({ email: earlier.email, password: earlier.password })).resolves.toBe(HTTP_STATUS.OK)
    await expect(
      db.select({ emailVerified: user.emailVerified, name: user.name }).from(user).where(eq(user.id, userId)),
    ).resolves.toStrictEqual([{ emailVerified: true, name: earlier.name }])
  })

  it("changes nothing when the later link is opened after the earlier one confirmed the address", async () => {
    const { earlier } = await signUpTwice()
    await openVerificationLink(firstLinkToken({ email: earlier.email, purpose: VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL }))

    await openVerificationLink(firstLinkToken({ email: earlier.email, purpose: VERIFICATION_EMAIL_PURPOSE.REPEATED_SIGN_UP }))

    await expect(signInStatus({ email: earlier.email, password: LATER_PASSWORD })).resolves.toBe(HTTP_STATUS.UNAUTHORIZED)
    await expect(signInStatus({ email: earlier.email, password: earlier.password })).resolves.toBe(HTTP_STATUS.OK)
  })

  it("sets the later password and name only when the later link is opened", async () => {
    const { earlier, userId } = await signUpTwice()

    await openVerificationLink(firstLinkToken({ email: earlier.email, purpose: VERIFICATION_EMAIL_PURPOSE.REPEATED_SIGN_UP }))
    await openVerificationLink(firstLinkToken({ email: earlier.email, purpose: VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL }))

    await expect(signInStatus({ email: earlier.email, password: earlier.password })).resolves.toBe(HTTP_STATUS.UNAUTHORIZED)
    await expect(signInStatus({ email: earlier.email, password: LATER_PASSWORD })).resolves.toBe(HTTP_STATUS.OK)
    await expect(
      db.select({ emailVerified: user.emailVerified, name: user.name }).from(user).where(eq(user.id, userId)),
    ).resolves.toStrictEqual([{ emailVerified: true, name: LATER_NAME }])
  })

  it("changes no other account when the later link is opened", async () => {
    const other = await signUpAndVerify()
    await addGitHubAndTwoFactor(other.userId)
    const { earlier } = await signUpTwice()

    await openVerificationLink(firstLinkToken({ email: earlier.email, purpose: VERIFICATION_EMAIL_PURPOSE.REPEATED_SIGN_UP }))

    await expect(auth.api.getSession({ headers: other.headers, query: { disableCookieCache: true } })).resolves.toMatchObject({
      user: { id: other.userId, twoFactorEnabled: true },
    })
    await expect(
      db.select({ providerId: account.providerId }).from(account).where(eq(account.userId, other.userId)).orderBy(account.providerId),
    ).resolves.toStrictEqual([{ providerId: AUTH_PROVIDER.CREDENTIAL }, { providerId: AUTH_PROVIDER.GITHUB }])
    await expect(db.select({ userId: twoFactor.userId }).from(twoFactor).where(eq(twoFactor.userId, other.userId))).resolves.toStrictEqual([
      { userId: other.userId },
    ])
  })

  it("keeps the earlier password when the account gained an order before the later link was opened", async () => {
    const { earlier, userId } = await signUpTwice()
    await db.insert(order).values(orderRow({ userId }))

    await openVerificationLink(firstLinkToken({ email: earlier.email, purpose: VERIFICATION_EMAIL_PURPOSE.REPEATED_SIGN_UP }))

    await expect(signInStatus({ email: earlier.email, password: LATER_PASSWORD })).resolves.toBe(HTTP_STATUS.UNAUTHORIZED)
    await expect(signInStatus({ email: earlier.email, password: earlier.password })).resolves.toBe(HTTP_STATUS.OK)
  })

  it("changes nothing when the later password is found in a known data breach", async () => {
    const earlier = createSignUp()
    await signUp({ body: earlier })
    aMinuteLater()

    await expect(signUp({ body: { ...earlier, password: BREACHED_PASSWORD } })).rejects.toThrow(AUTH_ERRORS.PASSWORD_COMPROMISED)

    await expect(signInStatus({ email: earlier.email, password: earlier.password })).resolves.toBe(HTTP_STATUS.FORBIDDEN)
  })
})

describe("a sign-up for an unconfirmed address whose account holds more than a password", () => {
  it("leaves an unconfirmed GitHub account that holds a session and an order as it is, and tells the address it has an account", async () => {
    const email = `github-${crypto.randomUUID()}@example.test`
    const { internalAdapter } = await auth.$context
    const { user: holder } = await internalAdapter.createOAuthUser(
      { email, emailVerified: false, name: "GitHub Holder" },
      { accountId: crypto.randomUUID(), providerId: AUTH_PROVIDER.GITHUB },
    )
    const { token } = await internalAdapter.createSession(holder.id)
    await db.insert(order).values(orderRow({ userId: holder.id }))

    await signUp({ body: { ...createSignUp(), email, name: LATER_NAME, password: LATER_PASSWORD } })

    await expect(internalAdapter.findSession(token)).resolves.toMatchObject({
      user: { email, emailVerified: false, id: holder.id, name: "GitHub Holder" },
    })
    await expect(db.select({ providerId: account.providerId }).from(account).where(eq(account.userId, holder.id))).resolves.toStrictEqual([
      { providerId: AUTH_PROVIDER.GITHUB },
    ])
    expect(sentPurposes(email)).toStrictEqual([ACCOUNT_EMAIL_PURPOSE.EXISTING_ACCOUNT])

    const [existingAccountNotice] = getSentEmails(email)

    expect(existingAccountNotice?.html).not.toContain("/auth/verify-email")
    await expect(signInStatus({ email, password: LATER_PASSWORD })).resolves.toBe(HTTP_STATUS.UNAUTHORIZED)
  })

  it.each([
    {
      hold: async (userId: string) => {
        await db.insert(license).values(licenseRow({ id: crypto.randomUUID(), polarLicenseKeyId: crypto.randomUUID(), userId }))
      },

      holding: "a licence",
    },
    {
      hold: async (userId: string) => {
        await db.insert(subscription).values(subscriptionRow({ id: crypto.randomUUID(), userId }))
      },

      holding: "a subscription",
    },
    {
      hold: async (userId: string) => {
        const { internalAdapter } = await auth.$context
        await internalAdapter.createSession(userId)
      },

      holding: "a session",
    },
    {
      hold: async (userId: string) => {
        await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, userId))
      },

      holding: "two-factor authentication",
    },
    {
      hold: async (userId: string) => {
        await db.update(user).set({ role: ROLE_CODES.EDITOR }).where(eq(user.id, userId))
      },

      holding: "a staff role",
    },
  ])("leaves an unconfirmed account with $holding as it is, and tells the address it has an account", async ({ hold }) => {
    const earlier = createSignUp()
    const { user: created } = await signUp({ body: earlier })
    await hold(created.id)
    aMinuteLater()

    await signUp({ body: { ...earlier, name: LATER_NAME, password: LATER_PASSWORD } })

    expect(sentPurposes(earlier.email)).toStrictEqual([VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL, ACCOUNT_EMAIL_PURPOSE.EXISTING_ACCOUNT])

    await openVerificationLink(firstLinkToken({ email: earlier.email, purpose: VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL }))

    await expect(signInStatus({ email: earlier.email, password: LATER_PASSWORD })).resolves.toBe(HTTP_STATUS.UNAUTHORIZED)
    await expect(db.select({ name: user.name }).from(user).where(eq(user.id, created.id))).resolves.toStrictEqual([{ name: earlier.name }])
  })
})
