import { env } from "cloudflare:workers"

import { createElement } from "react"

import { createHash } from "node:crypto"
import { describe, expect, it, vi } from "vite-plus/test"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { RESEND } from "~/src/integrations/resend/resend.constants"
import { sendBatchEmails, sendEmail } from "~/src/integrations/resend/resend.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { businessProfile } from "~/src/modules/business-profile/business-profile.schema"

import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import verifyMessages from "~/messages/pl-PL/emails.verify-email.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { VerifyEmail } from "~/src/presentation/emails/verify-email"

const PURPOSE = "sample-email"
const RECIPIENT = "ada@example.test"
const RESEND_IDEMPOTENCY_KEY_MAX_LENGTH = 256
const TEXTS = { locale: I18N.SUPPORTED_LOCALE.PL_PL, namespace: NAMESPACES.EMAILS.VERIFY_EMAIL }
const message = { ...TEXTS, react: createElement("p", null, "Hello"), subject: "Hello", to: RECIPIENT }

const sha256 = (value: string): string => createHash("sha256").update(value).digest("hex")

describe(sendEmail, () => {
  it("keys the request on its purpose and a SHA-256 digest of the token, so a retry is not sent twice", async () => {
    await sendEmail({ ...message, idempotency: { purpose: PURPOSE, token: "token-1" } })
    await sendEmail({ ...message, idempotency: { purpose: PURPOSE, token: "token-1" } })

    expect(getSentEmails(RECIPIENT)).toStrictEqual([expect.objectContaining({ idempotencyKey: `${PURPOSE}/${sha256("token-1")}` })])
  })

  it("takes an email whose text has changed since Resend sent it as sent, and logs its key", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue()
    await sendEmail({ ...message, idempotency: { purpose: PURPOSE, token: "token-11" } })

    await sendEmail({ ...message, idempotency: { purpose: PURPOSE, token: "token-11" }, subject: "Changed" })

    expect(getSentEmails(RECIPIENT).map(({ subject }) => subject)).toStrictEqual([message.subject])
    expect(warn).toHaveBeenCalledWith({ event: LOG_EVENT.EMAIL.ALREADY_SENT, key: `${PURPOSE}/${sha256("token-11")}` })
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it("stays within Resend's idempotency key limit however long the token is", async () => {
    const token = "x".repeat(RESEND_IDEMPOTENCY_KEY_MAX_LENGTH * 4)

    await sendEmail({ ...message, idempotency: { purpose: PURPOSE, token } })

    const [delivery] = getSentEmails(RECIPIENT)

    expect(delivery?.idempotencyKey).toBe(`${PURPOSE}/${sha256(token)}`)
    expect(delivery?.idempotencyKey?.length).toBeLessThanOrEqual(RESEND_IDEMPOTENCY_KEY_MAX_LENGTH)
  })

  it("renders the email with the texts of its namespace in the recipient's language", async () => {
    const react = createElement(VerifyEmail, { name: "Ada", verifyUrl: "https://example.com/verify" })

    await sendEmail({ ...message, idempotency: { purpose: PURPOSE, token: "token-10" }, react })

    const [email] = getSentEmails(RECIPIENT)

    expect(email?.html).toContain(verifyMessages.button)
  })

  it("sends from RESEND_EMAIL_FROM unless another sender is given", async () => {
    await sendEmail({ ...message, idempotency: { purpose: "default-sender", token: "token-2" } })
    await sendEmail({ ...message, from: "owner@example.test", idempotency: { purpose: "custom-sender", token: "token-3" } })

    expect(getSentEmails(RECIPIENT).map(({ from }) => from)).toStrictEqual([env.RESEND_EMAIL_FROM, "owner@example.test"])
  })

  it("sends replies to the business profile's support address unless another reply-to address is given", async () => {
    await sendEmail({ ...message, idempotency: { purpose: "default-reply-to", token: "token-5" } })
    await db.update(businessProfile).set({ supportEmail: "support@example.test" })
    await sendEmail({ ...message, idempotency: { purpose: "profile-reply-to", token: "token-6" } })
    await sendEmail({ ...message, idempotency: { purpose: "custom-reply-to", token: "token-7" }, replyTo: "buyer@example.test" })

    expect(getSentEmails(RECIPIENT).map(({ replyTo }) => replyTo)).toStrictEqual([
      [CONTACT_EMAIL],
      ["support@example.test"],
      ["buyer@example.test"],
    ])
  })

  it("sends replies to the site's contact address when no business profile is stored", async () => {
    await db.delete(businessProfile)

    await sendEmail({ ...message, idempotency: { purpose: "no-profile-reply-to", token: "token-8" } })

    expect(getSentEmails(RECIPIENT).map(({ replyTo }) => replyTo)).toStrictEqual([[CONTACT_EMAIL]])
  })

  it("throws with the subject, the purpose and Resend's reason when Resend rejects the email", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json(
        { message: "The domain is not verified.", name: "validation_error", statusCode: HTTP.STATUS.FORBIDDEN },
        { status: HTTP.STATUS.FORBIDDEN },
      ),
    )

    await expect(sendEmail({ ...message, idempotency: { purpose: PURPOSE, token: "token-4" } })).rejects.toThrow(
      new Error(`Failed to send "Hello" for ${PURPOSE}: The domain is not verified.`),
    )
  })

  it("leaves the recipient's address out of the error, even where Resend's reason repeats it, so a logged failure names no customer", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json(
        { message: `${RECIPIENT} is on the suppression list.`, name: "validation_error", statusCode: HTTP.STATUS.UNPROCESSABLE_CONTENT },
        { status: HTTP.STATUS.UNPROCESSABLE_CONTENT },
      ),
    )

    const failure = sendEmail({ ...message, idempotency: { purpose: PURPOSE, token: "token-9" } })

    await expect(failure).rejects.toThrow(
      new Error(`Failed to send "Hello" for ${PURPOSE}: ${RESEND.RECIPIENT_PLACEHOLDER} is on the suppression list.`),
    )
    await expect(failure).rejects.not.toThrow(RECIPIENT)
  })
})

describe(sendBatchEmails, () => {
  const batch = [
    { ...message, headers: { "X-Entity-Ref-ID": "first" }, subject: "One", to: "one@example.test" },
    { ...message, headers: {}, subject: "Two", to: "two@example.test" },
  ]

  it("sends every email with its own headers in one request keyed on its purpose, so a retry is not sent twice", async () => {
    const ids = await sendBatchEmails({ emails: batch, idempotency: { purpose: PURPOSE, token: "batch-1" } })
    const retried = await sendBatchEmails({ emails: batch, idempotency: { purpose: PURPOSE, token: "batch-1" } })
    const [firstId, secondId] = ids

    expect(retried).toStrictEqual(ids)
    expect(getSentEmails()).toStrictEqual([
      expect.objectContaining({
        from: env.RESEND_EMAIL_FROM,
        headers: { "X-Entity-Ref-ID": "first" },
        id: firstId,
        idempotencyKey: `${PURPOSE}/${sha256("batch-1")}`,
        replyTo: [CONTACT_EMAIL],
        to: ["one@example.test"],
      }),
      expect.objectContaining({ headers: {}, id: secondId, replyTo: [CONTACT_EMAIL], subject: "Two", to: ["two@example.test"] }),
    ])
  })

  it("sends the emails Resend accepts and logs the ones it refuses instead of failing the batch", async () => {
    const warn = vi.spyOn(console, "warn").mockReturnValue()

    const ids = await sendBatchEmails({
      emails: [...batch, { ...message, headers: {}, subject: "Three", to: "not-an-address" }],
      idempotency: { purpose: PURPOSE, token: "batch-3" },
    })

    expect(ids).toHaveLength(2)
    expect(getSentEmails().map(({ to }) => to)).toStrictEqual([["one@example.test"], ["two@example.test"]])
    expect(warn).toHaveBeenCalledWith(expect.objectContaining({ event: LOG_EVENT.EMAIL.BATCH, index: 2, purpose: PURPOSE }))
  })

  it("throws with the purpose, the size of the batch and Resend's reason when Resend rejects it", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json(
        { message: "Too many requests.", name: "rate_limit_exceeded", statusCode: HTTP.STATUS.TOO_MANY_REQUESTS },
        { status: HTTP.STATUS.TOO_MANY_REQUESTS },
      ),
    )

    await expect(
      sendBatchEmails({ emails: batch, from: "owner@example.test", idempotency: { purpose: PURPOSE, token: "batch-2" } }),
    ).rejects.toThrow(`Failed to send a batch of 2 emails for ${PURPOSE}: Too many requests.`)
  })
})
