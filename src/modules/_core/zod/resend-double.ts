import type { EmailApiOptions } from "resend"
import * as zod from "zod"

import { RESEND } from "~/src/integrations/resend/resend.constants"

import type { RequestSchema } from "~/src/modules/_core/types/request-schema"

const IDEMPOTENCY_KEY_MAX_LENGTH = 256

const MAX_RECIPIENTS = 50

const SENDER = /^(?:[^<>]+ <(?<named>[^<>]+)>|(?<bare>[^<>\s]+))$/u

const idempotencyKey = zod.string().nonempty().max(IDEMPOTENCY_KEY_MAX_LENGTH).nullable()

const resendAddress = zod.email()

const batchItems = zod.array(zod.unknown()).min(1).max(RESEND.BATCH_LIMIT)

const sender = zod.string().refine((value) => {
  const groups = SENDER.exec(value)?.groups

  return resendAddress.safeParse(groups?.["named"] ?? groups?.["bare"]).success
}, "from must be an email address or `Name <email address>`")

const sendEmail = zod.strictObject({
  from: sender,
  headers: zod.record(zod.string(), zod.string()).default({}),
  html: zod.string().min(1),
  reply_to: zod.union([resendAddress, zod.array(resendAddress).min(1)]).optional(),
  subject: zod.string().min(1),
  to: zod.union([resendAddress, zod.array(resendAddress).min(1).max(MAX_RECIPIENTS)]),
} satisfies RequestSchema<EmailApiOptions>)

const sendBatch = zod.array(sendEmail).min(1).max(RESEND.BATCH_LIMIT)

export const resendDoubleZodSchemas = {
  batchItems,
  idempotencyKey,
  sendBatch,
  sendEmail,
}
