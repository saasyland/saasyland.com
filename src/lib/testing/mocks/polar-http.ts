import type { models } from "@polar-sh/sdk/2026-10"
import * as zod from "zod"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Testing } from "~/src/modules/_core/types/testing"
import { polarDoubleZodSchemas } from "~/src/modules/_core/zod/polar-double"

import { refuse } from "~/src/lib/testing/mocks/provider-response"

export const respond = ({ body, status }: { readonly body: object; readonly status: number }): Response => Response.json(body, { status })

export const missing = ({ id, kind }: { readonly id: string; readonly kind: string }): never => {
  throw new Error(`The Polar test double has no ${kind} ${id}`)
}

export const notFound = (): Response =>
  respond({ body: { detail: "Not found", error: "ResourceNotFound" } satisfies models.ResourceNotFound, status: HTTP.STATUS.NOT_FOUND })

export const notPermitted = (detail: string): Response =>
  respond({ body: { detail, error: "NotPermitted" } satisfies models.NotPermitted, status: HTTP.STATUS.FORBIDDEN })

export const invalid = ({ issues, location }: { readonly issues: string; readonly location: string }): Response =>
  refuse({
    body: { detail: [{ loc: [location], msg: issues, type: "value_error" }] } satisfies models.HTTPValidationError,
    reason: `${location}: ${issues}`,
    status: HTTP.STATUS.UNPROCESSABLE_CONTENT,
  })

interface ReadEndpoint<Schema extends zod.ZodType> {
  readonly answer: (
    call: Testing["endpointCall"] & {
      readonly data: zod.output<Schema>
    },
  ) => Response
  readonly schema: Schema
}

const respondToRead = <Schema extends zod.ZodType>({
  answer,
  call,
  location,
  read,
}: Pick<ReadEndpoint<Schema>, "answer"> & {
  readonly call: Testing["endpointCall"]
  readonly location: string
  readonly read: zod.ZodSafeParseResult<zod.output<Schema>>
}): Response => {
  if (read.success) {
    return answer({ ...call, data: read.data })
  }

  return invalid({ issues: zod.prettifyError(read.error), location })
}

export const readsBody =
  <Schema extends zod.ZodType>({ answer, schema }: ReadEndpoint<Schema>) =>
  async (call: Testing["endpointCall"]): Promise<Response> =>
    respondToRead({ answer, call, location: "body", read: schema.safeParse(await call.request.json()) })

export const readsQuery =
  <Schema extends zod.ZodType>({ answer, schema }: ReadEndpoint<Schema>) =>
  (call: Testing["endpointCall"]): Promise<Response> => {
    const { searchParams } = new URL(call.request.url)
    const read = schema.safeParse(Object.fromEntries(searchParams))

    return Promise.resolve(respondToRead({ answer, call, location: "query", read }))
  }

export const respondPage = ({
  items,
  limit,
  page,
}: {
  readonly items: readonly object[]
  readonly limit: number
  readonly page: number
}): Response =>
  respond({
    body: {
      items: items.slice((page - 1) * limit, page * limit),
      pagination: { max_page: Math.max(1, Math.ceil(items.length / limit)), total_count: items.length },
    },
    status: HTTP.STATUS.OK,
  })

export const resourceId = (match: URLPatternResult): string => polarDoubleZodSchemas.resource.parse(match.pathname.groups).id
