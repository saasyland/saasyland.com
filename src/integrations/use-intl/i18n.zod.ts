import compile from "@eloqnt/icu-minify/compile"
import * as zod from "zod"

const compiledMessages: zod.ZodType = zod.record(
  zod.string(),
  zod.union([zod.string().transform((message) => compile(message)), zod.lazy(() => compiledMessages)]),
)

export const i18nZodSchemas = {
  compiledMessages,
}
