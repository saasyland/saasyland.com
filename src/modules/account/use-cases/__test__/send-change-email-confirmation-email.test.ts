import { env } from "cloudflare:workers"

import { getRequest } from "@tanstack/react-start/server"
import { createHash } from "node:crypto"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import { sendChangeEmailConfirmationEmail } from "~/src/modules/account/use-cases/send-change-email-confirmation-email"

import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import deMessages from "~/messages/de-DE/emails.change-email-confirmation-email.json"
import enMessages from "~/messages/en-US/emails.change-email-confirmation-email.json"
import plMessages from "~/messages/pl-PL/emails.change-email-confirmation-email.json"
import { ROUTES } from "~/src/routes"

const ORIGIN = "http://127.0.0.1:3000"
const confirmUrl = (callbackURL: string) => `${ORIGIN}/api/auth/verify-email?${new URLSearchParams({ callbackURL, token: "change-token" })}`
const NEW_EMAIL = "ada.new@example.test"
const USER = { email: "ada@example.test", name: "Ada Lovelace" }

const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex")

describe("change email confirmation delivery", () => {
  it.each([
    { callbackURL: ROUTES.APP.INDEX, cookie: I18N.SUPPORTED_LOCALE.PL_PL, locale: I18N.SUPPORTED_LOCALE.EN_US, messages: enMessages },
    { callbackURL: "/pl-PL/app", cookie: I18N.SUPPORTED_LOCALE.DE_DE, locale: I18N.SUPPORTED_LOCALE.PL_PL, messages: plMessages },
    { callbackURL: "/de-DE/app", cookie: I18N.SUPPORTED_LOCALE.PL_PL, locale: I18N.SUPPORTED_LOCALE.DE_DE, messages: deMessages },
  ])(
    "asks the current address to confirm in $locale, the locale of the page the change started on, not the $cookie cookie",
    async ({ callbackURL, cookie, locale, messages }) => {
      vi.mocked(getRequest).mockReturnValue(
        new Request(`${ORIGIN}/_serverFn/change-email`, { headers: { cookie: `${I18N.COOKIE_NAME}=${cookie}` } }),
      )
      const url = confirmUrl(callbackURL)

      await sendChangeEmailConfirmationEmail({ newEmail: NEW_EMAIL, token: "change-token", url, user: USER })

      const deliveries = getSentEmails(USER.email)

      expect(deliveries).toHaveLength(1)
      expect(deliveries[0]?.idempotencyKey).toBe(`${ACCOUNT.EMAIL_PURPOSE.CHANGE_EMAIL_CONFIRMATION}/${sha256("change-token")}`)
      expect(deliveries[0]).toMatchObject({ from: env.RESEND_EMAIL_FROM, subject: messages.subject, to: [USER.email] })

      const html = deliveries[0]?.html

      expect(html).toContain(`lang="${locale}"`)
      expect(html).toContain(`href="${url.replaceAll("&", "&amp;")}"`)
      expect(html).toContain(messages.heading)
      expect(html).toContain(messages.button)
      expect(html).toContain(USER.name)
      expect(html).toContain(NEW_EMAIL)
      expect(html).not.toContain("{newEmail}")
    },
  )
})
