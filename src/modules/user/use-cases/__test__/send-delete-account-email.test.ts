import { describe, expect, it, vi } from "vite-plus/test"

import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { sendDeleteAccountEmail } from "~/src/modules/user/use-cases/send-delete-account-email"
import { USER } from "~/src/modules/user/user.constants"

import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import enMessages from "~/messages/en-US/emails.delete-account-email.json"
import plMessages from "~/messages/pl-PL/emails.delete-account-email.json"
import { ROUTES } from "~/src/routes"

const ORIGIN = "http://127.0.0.1:3000"
const DELETED_USER = { email: "delete@example.test", name: "Ada Lovelace" }

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

vi.mock(import("@tanstack/react-start/server"), () => ({
  getRequest: vi.fn<() => Request>(() => new Request(`${ORIGIN}/api/auth/delete-user`)),
}))

const betterAuthLink = (callbackURL: string): string =>
  `${ORIGIN}/api/auth/delete-user/callback?token=emailed-token&callbackURL=${encodeURIComponent(callbackURL)}`

describe("account deletion email", () => {
  it.each([
    { callbackURL: ROUTES.APP.SETTINGS.DELETE_ACCOUNT, messages: enMessages, path: "" },
    { callbackURL: "/pl-PL/app/settings/delete-account", messages: plMessages, path: "/pl-PL" },
  ])("links $callbackURL to the confirmation page in its language", async ({ callbackURL, messages, path }) => {
    await sendDeleteAccountEmail({ token: "emailed-token", url: betterAuthLink(callbackURL), user: DELETED_USER })

    const email = getSentEmails(DELETED_USER.email).at(-1)

    expect(email?.subject).toBe(messages.subject)
    expect(email?.idempotencyKey?.startsWith(`${USER.EMAIL_PURPOSE.DELETE_ACCOUNT}/`)).toBe(true)
    expect(email?.html).toContain(`href="${ORIGIN}${path}/app/settings/delete-account?token=emailed-token"`)
    expect(email?.html).not.toContain("/api/auth/delete-user")
    expect(email?.html).not.toMatch(/\{\w+\}/u)
  })

  it("sends nothing once the address has had its emails for the hour", async () => {
    const recipient = { ...DELETED_USER, email: "limited@example.test" }
    await Array.fromAsync({ length: RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max + 1 }, (_, sent) =>
      sendDeleteAccountEmail({ token: `token-${sent}`, url: betterAuthLink(ROUTES.APP.SETTINGS.DELETE_ACCOUNT), user: recipient }),
    )

    expect(getSentEmails(recipient.email)).toHaveLength(RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max)
  })
})
