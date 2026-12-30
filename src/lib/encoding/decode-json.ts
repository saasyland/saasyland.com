import type * as zod from "zod"

import { attempt } from "~/src/lib/errors/result"

export const decodeJson = <TValue>({ schema, text }: { readonly schema: zod.ZodType<TValue>; readonly text: string }): TValue[] => {
  const decoded = attempt(() => schema.parse(JSON.parse(text)))

  return decoded.ok ? [decoded.value] : []
}
