import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import type { PolarScope } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

export type RequestSchema<Model> = { readonly [Key in keyof Model]?: zod.ZodType<Model[Key]> }

export const MAX_PAGE_SIZE = 100

export const respond = ({ body, status }: { readonly body?: unknown; readonly status: number }): Response =>
  body === undefined ? new Response(undefined, { status }) : Response.json(body, { status })

export const found = <Value>({
  id,
  kind,
  value,
}: {
  readonly id: string
  readonly kind: string
  readonly value: Value | null | undefined
}): Value => {
  if (value === undefined || value === null) {
    throw new Error(`The Polar test double has no ${kind} ${id}`)
  }

  return value
}

export const notFound = (): Response =>
  respond({ body: { detail: "Not found", error: "ResourceNotFound" } satisfies models.ResourceNotFound, status: HTTP_STATUS.NOT_FOUND })

export const notPermitted = (detail: string): Response =>
  respond({ body: { detail, error: "NotPermitted" } satisfies models.NotPermitted, status: HTTP_STATUS.FORBIDDEN })

export const refuse = ({ body, reason, status }: { readonly body: unknown; readonly reason: string; readonly status: number }) => ({
  reason,
  response: respond({ body, status }),
})

export type Reply = ReturnType<typeof refuse> | Response

export const invalid = ({ issues, location }: { readonly issues: string; readonly location: string }) =>
  refuse({
    body: { detail: [{ loc: [location], msg: issues, type: "value_error" }] } satisfies models.HTTPValidationError,
    reason: `${location}: ${issues}`,
    status: HTTP_STATUS.UNPROCESSABLE_CONTENT,
  })

export interface EndpointCall {
  readonly match: URLPatternResult
  readonly request: Request
}

export interface Endpoint {
  method: string
  pattern: URLPattern
  respond: (call: EndpointCall) => Promise<Reply> | Reply
  scope: PolarScope
}

const resourceSchema = zod.object({ id: zod.string() })

export const resourceId = (match: URLPatternResult): string => resourceSchema.parse(match.pathname.groups).id
