import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import type { PolarScope } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

export type RequestSchema<Model> = { readonly [Key in keyof Model]?: zod.ZodType<Model[Key]> }

export const MAX_PAGE_SIZE = 100

export const respond = (status: number, body?: unknown): Response =>
  body === undefined ? new Response(undefined, { status }) : Response.json(body, { status })

export const found = <Value>(value: Value | null | undefined, kind: string, id: string): Value => {
  if (value === undefined || value === null) {
    throw new Error(`The Polar test double has no ${kind} ${id}`)
  }

  return value
}

export const notFound = (): Response =>
  respond(HTTP_STATUS.NOT_FOUND, { detail: "Not found", error: "ResourceNotFound" } satisfies models.ResourceNotFound)

export const notPermitted = (detail: string): Response =>
  respond(HTTP_STATUS.FORBIDDEN, { detail, error: "NotPermitted" } satisfies models.NotPermitted)

export const refuse = (status: number, body: unknown, reason: string) => ({ reason, response: respond(status, body) })

export type Reply = ReturnType<typeof refuse> | Response

export const invalid = (location: string, issues: string) =>
  refuse(
    HTTP_STATUS.UNPROCESSABLE_CONTENT,
    { detail: [{ loc: [location], msg: issues, type: "value_error" }] } satisfies models.HTTPValidationError,
    `${location}: ${issues}`,
  )

export interface Endpoint {
  method: string
  pattern: URLPattern
  respond: (request: Request, match: URLPatternResult) => Promise<Reply> | Reply
  scope: PolarScope
}

const resourceSchema = zod.object({ id: zod.string() })

export const resourceId = (match: URLPatternResult): string => resourceSchema.parse(match.pathname.groups).id
