import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import type { JSX } from "react"

import { resendClient } from "~/src/integrations/resend/resend.config"
import { RECIPIENT_PLACEHOLDER } from "~/src/integrations/resend/resend.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { getSupportEmail } from "~/src/modules/business-profile/use-cases/get-support-email"

import { sha256Hex } from "~/src/lib/crypto/hex"
import { logger } from "~/src/lib/errors/logger"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

interface EmailIdempotency {
  readonly purpose: string
  readonly token: string
}

interface SendEmailOptions {
  readonly from?: string
  readonly idempotency: EmailIdempotency
  readonly react: JSX.Element
  readonly replyTo?: string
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

export const sendEmail = async ({
  from = env.RESEND_EMAIL_FROM,
  idempotency,
  react,
  replyTo,
  subject,
  to,
}: SendEmailOptions): Promise<string> => {
  const { data, error } = await resendClient().emails.send(
    { from, react, replyTo: replyTo ?? (await supportAddress()), subject, to },
    { idempotencyKey: await idempotencyKey(idempotency) },
  )

  if (error) {
    throw new Error(`Failed to send "${subject}" for ${idempotency.purpose}: ${error.message.replaceAll(to, RECIPIENT_PLACEHOLDER)}`)
  }

  return data.id
}

export const sendBatchEmails = async ({ emails, from = env.RESEND_EMAIL_FROM, idempotency }: SendBatchEmailsOptions): Promise<string[]> => {
  const replyTo = await supportAddress()
  const { data, error } = await resendClient().batch.send(
    emails.map(({ headers, react, subject, to }) => ({ from, headers: { ...headers }, react, replyTo, subject, to })),
    { batchValidation: "permissive", idempotencyKey: await idempotencyKey(idempotency) },
  )

  if (error) {
    throw new Error(`Failed to send a batch of ${emails.length} emails for ${idempotency.purpose}: ${error.message}`)
  }

  for (const refusal of data.errors) {
    logger.warn({
      details: { index: refusal.index, purpose: idempotency.purpose, reason: refusal.message },
      event: LOG_EVENT.EMAIL.BATCH,
    })
  }

  return data.data.map(({ id }) => id)
}
