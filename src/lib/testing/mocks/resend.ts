import { env } from "cloudflare:workers"

import type { CreateEmailResponseSuccess, ErrorResponse } from "resend"
import * as zod from "zod"

import { resendClient } from "~/src/integrations/resend/resend.config"
import { RESEND } from "~/src/integrations/resend/resend.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Testing } from "~/src/modules/_core/types/testing"
import { resendDoubleZodSchemas } from "~/src/modules/_core/zod/resend-double"

import { refuse } from "~/src/lib/testing/mocks/provider-response"

const EMAILS_PATH = "/emails"

const BATCH_PATH = "/emails/batch"

interface SentEmail {
  readonly from: string
  readonly headers: Readonly<Record<string, string>>
  readonly html: string
  readonly id: string
  readonly idempotencyKey: string | null
  readonly replyTo: readonly string[]
  readonly subject: string
  readonly to: readonly string[]
}

const sentEmails: SentEmail[] = []
const idempotentRequests = new Map<string | null, { readonly body: string; readonly reply: Delivery["reply"] }>()

export const getSentEmails = (recipient?: string): SentEmail[] => sentEmails.filter(({ to }) => !recipient || to.includes(recipient))

const resetResend = (): void => {
  sentEmails.length = 0
  idempotentRequests.clear()
}

type Refusal = Exclude<ErrorResponse, { name: "resource_in_use" }>

const refuseDelivery = ({
  message,
  name,
  statusCode,
}: {
  readonly message: string
  readonly name: Refusal["name"]
  readonly statusCode: number
}): Response => refuse({ body: { message, name, statusCode } satisfies Refusal, reason: `${name}: ${message}`, status: statusCode })

interface Delivery {
  readonly emails: readonly { readonly email: zod.infer<typeof resendDoubleZodSchemas.sendEmail>; readonly id: string }[]
  readonly reply:
    | CreateEmailResponseSuccess
    | {
        readonly data: readonly CreateEmailResponseSuccess[]
        readonly errors?: readonly { readonly index: number; readonly message: string }[]
      }
}

const deliver = async ({ request, schema }: { readonly request: Request; readonly schema: zod.ZodType<Delivery> }) => {
  const idempotencyKey = request.headers.get("Idempotency-Key")
  if (!resendDoubleZodSchemas.idempotencyKey.safeParse(idempotencyKey).success) {
    return refuseDelivery({
      message: "Key must be between 1 and 256 characters.",
      name: "invalid_idempotency_key",
      statusCode: HTTP.STATUS.BAD_REQUEST,
    })
  }

  const body = await request.text()

  const delivery = schema.safeParse(JSON.parse(body))
  if (!delivery.success) {
    return refuseDelivery({
      message: zod.prettifyError(delivery.error),
      name: "validation_error",
      statusCode: HTTP.STATUS.UNPROCESSABLE_CONTENT,
    })
  }

  const previous = idempotentRequests.get(idempotencyKey)
  if (previous && previous.body !== body) {
    return refuseDelivery({
      message: "Same idempotency key used with a different request payload.",
      name: RESEND.ERROR.INVALID_IDEMPOTENT_REQUEST,
      statusCode: HTTP.STATUS.CONFLICT,
    })
  }

  if (previous) {
    return Response.json(previous.reply)
  }

  sentEmails.push(
    ...delivery.data.emails.map(({ email: { reply_to: replyTo = [], ...email }, id }) => ({
      ...email,
      id,
      idempotencyKey,
      replyTo: [replyTo].flat(),
      to: [email.to].flat(),
    })),
  )
  if (typeof idempotencyKey === "string") {
    idempotentRequests.set(idempotencyKey, { body, reply: delivery.data.reply })
  }

  return Response.json(delivery.data.reply)
}

const singleDelivery = resendDoubleZodSchemas.sendEmail.transform((email): Delivery => {
  const id = crypto.randomUUID()

  return { emails: [{ email, id }], reply: { id } }
})

const batchDelivery = resendDoubleZodSchemas.sendBatch.transform((emails): Delivery => {
  const sent = emails.map((email) => ({ email, id: crypto.randomUUID() }))

  return { emails: sent, reply: { data: sent.map(({ id }) => ({ id })) } }
})

const permissiveBatchDelivery = resendDoubleZodSchemas.batchItems.transform((items): Delivery => {
  const checked = items.map((item, index) => ({ index, result: resendDoubleZodSchemas.sendEmail.safeParse(item) }))
  const sent = checked.flatMap(({ result }) => (result.success ? [{ email: result.data, id: crypto.randomUUID() }] : []))
  const errors = checked.flatMap(({ index, result }) => (result.success ? [] : [{ index, message: zod.prettifyError(result.error) }]))

  return { emails: sent, reply: { data: sent.map(({ id }) => ({ id })), errors } }
})

const PERMISSIVE = "permissive"

const ROUTES = new Map<string, zod.ZodType<Delivery>>([
  [EMAILS_PATH, singleDelivery],
  [BATCH_PATH, batchDelivery],
])

export const resendApi = {
  origin: new URL(resendClient().baseUrl).origin,
  reset: resetResend,

  respond: async (request: Request) => {
    if (request.headers.get("Authorization") !== `Bearer ${env.RESEND_API_KEY}`) {
      return refuseDelivery({
        message: "Missing or invalid API key in the authorization header.",
        name: "missing_api_key",
        statusCode: HTTP.STATUS.UNAUTHORIZED,
      })
    }

    const path = new URL(request.url).pathname

    const route =
      path === BATCH_PATH && request.headers.get("x-batch-validation") === PERMISSIVE ? permissiveBatchDelivery : ROUTES.get(path)
    if (request.method === HTTP.METHOD.POST && route) {
      return deliver({ request, schema: route })
    }

    return refuseDelivery({
      message: `The test double does not serve ${request.method} ${request.url}`,
      name: "not_found",
      statusCode: HTTP.STATUS.NOT_FOUND,
    })
  },
}

export const RESEND_PROVIDER_DOUBLES = [resendApi] as const satisfies readonly Testing["providerDouble"][]
