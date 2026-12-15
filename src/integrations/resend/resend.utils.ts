import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import type { JSX } from "react"

import { render } from "react-email"

import { resendClient } from "~/src/integrations/resend/resend.config"

import { getSupportEmail } from "~/src/modules/business-profile/use-cases/get-support-email"

import { sha256Hex } from "~/src/lib/hex"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

interface EmailIdempotency {
  readonly purpose: string
  readonly token: string
}

interface EmailContent {
  readonly from?: string
  readonly react: JSX.Element
  readonly replyTo?: string
  readonly subject: string
  readonly to: string
}

interface SendEmailOptions extends EmailContent {
  readonly idempotency: EmailIdempotency
}

export interface RenderedEmail {
  readonly from: string
  readonly html: string
  readonly replyTo: string
  readonly subject: string
  readonly to: string
}

const SUPPORT_ADDRESSES: readonly (() => Promise<string>)[] = [getSupportEmail]

const supportAddress = async (): Promise<string> => {
  const [address = CONTACT_EMAIL] = await Promise.all(SUPPORT_ADDRESSES.map((read) => read()))

  return address
}

const idempotencyKey = async ({ purpose, token }: EmailIdempotency): Promise<string> => `${purpose}/${await sha256Hex(token)}`

interface BatchEmail {
  readonly headers: Readonly<Record<string, string>>
  readonly react: JSX.Element
  readonly subject: string
  readonly to: string
}

interface SendBatchEmailsOptions {
  readonly emails: readonly BatchEmail[]
  readonly from?: string
  readonly idempotency: EmailIdempotency
}

export const renderEmail = async ({ from = env.RESEND_EMAIL_FROM, react, replyTo, subject, to }: EmailContent): Promise<RenderedEmail> => ({
  from,
  html: await render(react),
  replyTo: replyTo ?? (await supportAddress()),
  subject,
  to,
})

export const sendRenderedEmail = async (email: RenderedEmail, idempotency: EmailIdempotency): Promise<string> => {
  const { data, error } = await resendClient().emails.send({ ...email }, { idempotencyKey: await idempotencyKey(idempotency) })

  if (error) {
    throw new Error(`Failed to send "${email.subject}" to ${email.to}: ${error.message}`)
  }

  return data.id
}

export const sendEmail = async ({ idempotency, ...content }: SendEmailOptions): Promise<string> =>
  sendRenderedEmail(await renderEmail(content), idempotency)

export const sendBatchEmails = async ({ emails, from = env.RESEND_EMAIL_FROM, idempotency }: SendBatchEmailsOptions): Promise<string[]> => {
  const replyTo = await supportAddress()
  const { data, error } = await resendClient().batch.send(
    emails.map(({ headers, react, subject, to }) => ({ from, headers: { ...headers }, react, replyTo, subject, to })),
    { batchValidation: "permissive", idempotencyKey: await idempotencyKey(idempotency) },
  )

  if (error) {
    throw new Error(`Failed to send a batch of ${String(emails.length)} emails for ${idempotency.purpose}: ${error.message}`)
  }

  for (const refusal of data.errors) {
    console.warn(`[resend] ${idempotency.purpose}: Resend refused email ${String(refusal.index)} of a batch: ${refusal.message}`)
  }

  return data.data.map(({ id }) => id)
}
