import { env } from "cloudflare:workers"

import { getRequest } from "@tanstack/react-start/server"
import { createHash } from "node:crypto"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { sendResetPasswordEmail } from "~/src/modules/verification/use-cases/send-reset-password-email"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import deMessages from "~/messages/de-DE/emails.reset-password-email.json"
import enMessages from "~/messages/en-US/emails.reset-password-email.json"
import plMessages from "~/messages/pl-PL/emails.reset-password-email.json"
import { ROUTES } from "~/src/routes"

const ORIGIN = "http://127.0.0.1:3000"
const resetUrl = (callbackURL: string) => `${ORIGIN}/api/auth/reset-password/reset-token?${new URLSearchParams({ callbackURL })}`
const USER = { email: "ada@example.test", name: "Ada Lovelace" }

const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex")

describe("reset password email delivery", () => {
  it.each([
    {
      callbackURL: ROUTES.AUTH.RESET_PASSWORD,
      cookie: I18N.SUPPORTED_LOCALE.PL_PL,
      locale: I18N.SUPPORTED_LOCALE.EN_US,
      messages: enMessages,
    },
    {
      callbackURL: "/pl-PL/auth/reset-password",
      cookie: I18N.SUPPORTED_LOCALE.DE_DE,
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      messages: plMessages,
    },
    {
      callbackURL: "/de-DE/auth/reset-password",
      cookie: I18N.SUPPORTED_LOCALE.PL_PL,
      locale: I18N.SUPPORTED_LOCALE.DE_DE,
      messages: deMessages,
    },
  ])(
    "sends the reset link in $locale, the locale of the page it was requested from, not the $cookie cookie",
    async ({ callbackURL, cookie, locale, messages }) => {
      vi.mocked(getRequest).mockReturnValue(
        new Request(`${ORIGIN}/_serverFn/request-password-reset`, { headers: { cookie: `${I18N.COOKIE_NAME}=${cookie}` } }),
      )
      const url = resetUrl(callbackURL)

      await sendResetPasswordEmail({ token: "reset-token", url, user: USER })

      const deliveries = getSentEmails(USER.email)

      expect(deliveries).toHaveLength(1)
      expect(deliveries[0]?.idempotencyKey).toBe(`${VERIFICATION.EMAIL_PURPOSE.RESET_PASSWORD}/${sha256("reset-token")}`)
      expect(deliveries[0]).toMatchObject({ from: env.RESEND_EMAIL_FROM, subject: messages.subject, to: [USER.email] })

      const html = deliveries[0]?.html

      expect(html).toContain(`lang="${locale}"`)
      expect(html).toContain(`href="${url}"`)
      expect(html).toContain(messages.heading)
      expect(html).toContain(messages.button)
      expect(html).toContain(USER.name)
      expect(html).not.toContain("{name}")
    },
  )

  it("sends at most three reset emails to one address per hour", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request(`${ORIGIN}/_serverFn/request-password-reset`))
    const consoleWarn = vi.spyOn(console, "warn").mockReturnValue()

    await Array.fromAsync(["token-1", "token-2", "token-3", "token-4"], (token) =>
      sendResetPasswordEmail({ token, url: resetUrl(ROUTES.AUTH.RESET_PASSWORD), user: USER }),
    )

    expect(getSentEmails(USER.email)).toHaveLength(3)
    expect(consoleWarn).toHaveBeenCalledWith({ event: LOG_EVENT.RATE_LIMIT.RECIPIENT, kind: VERIFICATION.EMAIL_PURPOSE.RESET_PASSWORD })
  })
})
