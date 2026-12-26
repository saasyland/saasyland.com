import type * as zod from "zod"

import { decodeJson } from "~/src/lib/encoding/decode-json"
import { attempt } from "~/src/lib/errors/result"

const decodeSegment = (segment: string): unknown[] => {
  const decoded = attempt(() => Uint8Array.fromBase64(segment, { alphabet: "base64url" }))

  return decoded.ok ? decodeJson(new TextDecoder().decode(decoded.value)) : []
}

export const readUnverifiedJwtPayload = <Schema extends zod.ZodType>({
  schema,
  token,
}: {
  readonly schema: Schema
  readonly token: string
}): zod.output<Schema> | undefined => {
  const [, segment = ""] = token.split(".")
  const [payload] = decodeSegment(segment)

  return schema.safeParse(payload).data
}
