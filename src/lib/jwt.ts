import type * as zod from "zod"

import { decodeJson } from "~/src/lib/decode-json"
import { attempt } from "~/src/lib/result"

const PAYLOAD_SEGMENT = 1

const decodeSegment = (segment: string): unknown[] => {
  const decoded = attempt(() => atob(segment.replaceAll("-", "+").replaceAll("_", "/")))

  return decoded.ok ? decodeJson(decoded.value) : []
}

export const readUnverifiedJwtPayload = <Schema extends zod.ZodType>({
  schema,
  token,
}: {
  readonly schema: Schema
  readonly token: string
}): zod.output<Schema> | undefined => {
  const [payload] = decodeSegment(token.split(".")[PAYLOAD_SEGMENT] ?? "")

  return schema.safeParse(payload).data
}
