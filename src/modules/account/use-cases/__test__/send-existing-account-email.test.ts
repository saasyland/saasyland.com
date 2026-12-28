import { env } from "cloudflare:workers"

import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import { account } from "~/src/modules/account/account.schema"
import { sendExistingAccountEmail } from "~/src/modules/account/use-cases/send-existing-account-email"
import { user } from "~/src/modules/user/user.schema"

import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import deMessages from "~/messages/de-DE/emails.existing-account-email.json"
import enMessages from "~/messages/en-US/emails.existing-account-email.json"
import plMessages from "~/messages/pl-PL/emails.existing-account-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ORIGIN = "http://127.0.0.1:3000"
const USER = { email: "ada@example.test", id: "ada", name: "Ada Lovelace" }

const linkAccounts = async (providers: readonly string[]) => {
  const id = crypto.randomUUID()
  const holder = { email: `${id}@example.test`, id, name: USER.name }
  await db.insert(user).values({ ...holder, emailVerified: true })
  await db
    .insert(account)
    .values(providers.map((providerId) => ({ accountId: `${providerId}-${id}`, id: `${providerId}-${id}`, providerId, userId: id })))

  return holder
}

describe("existing account email delivery", () => {
  it.each([
    { callbackURL: ROUTES.AUTH.CALLBACK, cookie: I18N.SUPPORTED_LOCALE.PL_PL, messages: enMessages, path: "", search: "" },
    {
      callbackURL: "/pl-PL/auth/callback?redirect=%2Fpl-PL%2Fapp",
      cookie: I18N.SUPPORTED_LOCALE.DE_DE,
      messages: plMessages,
      path: "/pl-PL",
      search: "?redirect=%2Fpl-PL%2Fapp",
    },
    { callbackURL: `${ORIGIN}/de-DE/auth/callback`, cookie: I18N.SUPPORTED_LOCALE.PL_PL, messages: deMessages, path: "/de-DE", search: "" },
  ])(
    "links to sign-in and password reset in the locale of $callbackURL, not the $cookie cookie",
    async ({ callbackURL, cookie, messages, path, search }) => {
      vi.mocked(getRequest).mockReturnValue(
        new Request(`${ORIGIN}/api/auth/sign-up/email`, { headers: { cookie: `${I18N.COOKIE_NAME}=${cookie}` } }),
      )

      await sendExistingAccountEmail({ callbackURL, user: USER })

      const deliveries = getSentEmails(USER.email)

      expect(deliveries).toHaveLength(1)
      expect(deliveries[0]).toMatchObject({
        from: env.RESEND_EMAIL_FROM,
        subject: formattedText({ message: messages.subject, values: { appName: APP_NAME } }),
        to: [USER.email],
      })
      expect(deliveries[0]?.idempotencyKey?.startsWith(`${ACCOUNT.EMAIL_PURPOSE.EXISTING_ACCOUNT}/`)).toBe(true)

      const html = deliveries[0]?.html

      expect(html).toContain(`href="${ORIGIN}${path}/auth/sign-in${search}"`)
      expect(html).toContain(`href="${ORIGIN}${path}/auth/forgot-password"`)
      expect(html).toContain(messages.button)
      expect(html).toContain(messages.fallback)
      expect(html).toContain(USER.name)
      expect(html).not.toMatch(/\{\w+\}/u)
    },
  )

  it.each([
    {
      methods: "You can sign in with your email and password, GitHub, or Google.",
      providers: [AUTH.PROVIDER.GITHUB, AUTH.PROVIDER.CREDENTIAL, AUTH.PROVIDER.GOOGLE],
    },
    { methods: "You can sign in with GitHub.", providers: [AUTH.PROVIDER.GITHUB] },
    { methods: "You can sign in with your email and password.", providers: [AUTH.PROVIDER.CREDENTIAL] },
  ])("names the sign-in methods the account already has: $providers", async ({ methods, providers }) => {
    const holder = await linkAccounts(providers)

    await sendExistingAccountEmail({ callbackURL: ROUTES.AUTH.CALLBACK, user: holder })

    expect(getSentEmails(holder.email)[0]?.html).toContain(methods)
  })

  it("leaves out the sign-in methods when the account has none it can name", async () => {
    const holder = await linkAccounts(["passkey"])

    await sendExistingAccountEmail({ callbackURL: ROUTES.AUTH.CALLBACK, user: holder })

    expect(getSentEmails(holder.email)[0]?.html).not.toContain("You can sign in with")
  })

  it("gives every notice its own idempotency key, so a later sign-up attempt is reported again", async () => {
    await sendExistingAccountEmail({ callbackURL: ROUTES.AUTH.CALLBACK, user: USER })
    await sendExistingAccountEmail({ callbackURL: ROUTES.AUTH.CALLBACK, user: USER })

    const keys = getSentEmails(USER.email).map(({ idempotencyKey }) => idempotencyKey)

    expect(keys).toHaveLength(2)
    expect(new Set(keys).size).toBe(2)
  })

  it("sends at most three notices to one address per hour", async () => {
    const consoleWarn = vi.spyOn(console, "warn").mockReturnValue()

    await Array.fromAsync({ length: 4 }, () => sendExistingAccountEmail({ callbackURL: ROUTES.AUTH.CALLBACK, user: USER }))

    expect(getSentEmails(USER.email)).toHaveLength(3)
    expect(consoleWarn).toHaveBeenCalledWith({ event: LOG_EVENT.RATE_LIMIT.RECIPIENT, kind: ACCOUNT.EMAIL_PURPOSE.EXISTING_ACCOUNT })
  })
})
