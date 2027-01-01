import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { type JSX, createElement } from "react"

import { resendClient } from "~/src/integrations/resend/resend.config"
import { RESEND } from "~/src/integrations/resend/resend.constants"
import { combineMessages, loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { getSupportEmail } from "~/src/modules/business-profile/use-cases/get-support-email"

import { sha256Hex } from "~/src/lib/crypto/hex"
import { logger } from "~/src/lib/errors/logger"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailTranslations } from "~/src/presentation/emails/_components/email-translations"

interface EmailIdempotency {
  readonly purpose: string
  readonly token: string
}

interface Email {
  readonly locale: I18n["locale"]
  readonly namespace: string
  readonly react: JSX.Element
  readonly subject: string
  readonly to: string
}

const SUPPORT_ADDRESSES: readonly (() => Promise<string>)[] = [getSupportEmail]

const supportAddress = async (): Promise<string> => {
  const [address = CONTACT_EMAIL] = await Promise.all(SUPPORT_ADDRESSES.map((read) => read()))

  return address
}

const idempotencyKey = async ({ purpose, token }: EmailIdempotency): Promise<string> => `${purpose}/${await sha256Hex(token)}`

const translated = async ({ locale, namespace, react }: Pick<Email, "locale" | "namespace" | "react">): Promise<JSX.Element> => {
  const files = [NAMESPACES.COMMON, namespace].map(async (name) => ({
    messages: await loadNamespace({ locale, namespace: name }),
    namespace: name,
  }))
  const messages = combineMessages({ files: await Promise.all(files) })

  return createElement(EmailTranslations, { locale, messages }, react)
}

export const sendEmail = async ({
  from = env.RESEND_EMAIL_FROM,
  idempotency,
  locale,
  namespace,
  react,
  replyTo,
  subject,
  to,
}: Email & {
  readonly from?: string
  readonly idempotency: EmailIdempotency
  readonly replyTo?: string
}): Promise<void> => {
  const key = await idempotencyKey(idempotency)
  const { error } = await resendClient().emails.send(
    { from, react: await translated({ locale, namespace, react }), replyTo: replyTo ?? (await supportAddress()), subject, to },
    { idempotencyKey: key },
  )

  if (error?.name === RESEND.ERROR.INVALID_IDEMPOTENT_REQUEST) {
    logger.warn({ details: { key }, event: LOG_EVENT.EMAIL.ALREADY_SENT })

    return
  }

  if (error) {
    throw new Error(`Failed to send "${subject}" for ${idempotency.purpose}: ${error.message.replaceAll(to, RESEND.RECIPIENT_PLACEHOLDER)}`)
  }
}

export const sendBatchEmails = async ({
  emails,
  from = env.RESEND_EMAIL_FROM,
  idempotency,
}: {
  readonly emails: readonly (Email & { readonly headers: Readonly<Record<string, string>> })[]
  readonly from?: string
  readonly idempotency: EmailIdempotency
}): Promise<string[]> => {
  const replyTo = await supportAddress()
  const { data, error } = await resendClient().batch.send(
    await Promise.all(
      emails.map(async ({ headers, subject, to, ...email }) => ({
        from,
        headers: { ...headers },
        react: await translated(email),
        replyTo,
        subject,
        to,
      })),
    ),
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
