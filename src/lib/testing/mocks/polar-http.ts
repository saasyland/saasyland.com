import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import type { PolarScope } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { refuse } from "~/src/lib/testing/mocks/provider-response"

export type RequestSchema<Model> = { readonly [Key in keyof Model]?: zod.ZodType<Model[Key]> }

export const MAX_PAGE_SIZE = 100

export const respond = ({ body, status }: { readonly body: unknown; readonly status: number }): Response => Response.json(body, { status })

export const missing = ({ id, kind }: { readonly id: string; readonly kind: string }): never => {
  throw new Error(`The Polar test double has no ${kind} ${id}`)
}

export const notFound = (): Response =>
  respond({ body: { detail: "Not found", error: "ResourceNotFound" } satisfies models.ResourceNotFound, status: HTTP_STATUS.NOT_FOUND })

export const notPermitted = (detail: string): Response =>
  respond({ body: { detail, error: "NotPermitted" } satisfies models.NotPermitted, status: HTTP_STATUS.FORBIDDEN })

export const invalid = ({ issues, location }: { readonly issues: string; readonly location: string }): Response =>
  refuse({
    body: { detail: [{ loc: [location], msg: issues, type: "value_error" }] } satisfies models.HTTPValidationError,
    reason: `${location}: ${issues}`,
    status: HTTP_STATUS.UNPROCESSABLE_CONTENT,
  })

export interface EndpointCall {
  readonly match: URLPatternResult
  readonly request: Request
}

interface ReadCall<Schema extends zod.ZodType> extends EndpointCall {
  readonly data: zod.output<Schema>
}

interface ReadEndpoint<Schema extends zod.ZodType> {
  readonly answer: (call: ReadCall<Schema>) => Response
  readonly schema: Schema
}

const respondToRead = <Schema extends zod.ZodType>({
  answer,
  call,
  input,
  location,
  schema,
}: ReadEndpoint<Schema> & { readonly call: EndpointCall; readonly input: unknown; readonly location: string }): Response => {
  const read = schema.safeParse(input)
  if (read.success) {
    return answer({ ...call, data: read.data })
  }

  return invalid({ issues: zod.prettifyError(read.error), location })
}

export const readsBody =
  <Schema extends zod.ZodType>(endpoint: ReadEndpoint<Schema>) =>
  async (call: EndpointCall): Promise<Response> =>
    respondToRead({ ...endpoint, call, input: await call.request.json(), location: "body" })

export const readsQuery =
  <Schema extends zod.ZodType>(endpoint: ReadEndpoint<Schema>) =>
  (call: EndpointCall): Promise<Response> => {
    const { searchParams } = new URL(call.request.url)

    return Promise.resolve(respondToRead({ ...endpoint, call, input: Object.fromEntries(searchParams), location: "query" }))
  }

export const respondPage = ({
  items,
  limit,
  page,
}: {
  readonly items: readonly unknown[]
  readonly limit: number
  readonly page: number
}): Response =>
  respond({
    body: {
      items: items.slice((page - 1) * limit, page * limit),
      pagination: { max_page: Math.max(1, Math.ceil(items.length / limit)), total_count: items.length },
    },
    status: HTTP_STATUS.OK,
  })

export interface Endpoint {
  method: string
  pattern: URLPattern
  respond: (call: EndpointCall) => Promise<Response>
  scope: PolarScope
}

const resourceSchema = zod.object({ id: zod.string() })

export const resourceId = (match: URLPatternResult): string => resourceSchema.parse(match.pathname.groups).id
