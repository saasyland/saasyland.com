import type * as zod from "zod"

import { decodeJson } from "~/src/lib/encoding/decode-json"
import { attempt } from "~/src/lib/errors/result"

const decodeSegment = (segment: string): string => {
  const decoded = attempt(() => Uint8Array.fromBase64(segment, { alphabet: "base64url" }))

  return decoded.ok ? new TextDecoder().decode(decoded.value) : ""
}

export const readUnverifiedJwtPayload = <TPayload>({
  schema,
  token,
}: {
  readonly schema: zod.ZodType<TPayload>
  readonly token: string
}): TPayload | undefined => {
  const [, segment = ""] = token.split(".")
  const [payload] = decodeJson({ schema, text: decodeSegment(segment) })

  return payload
}
