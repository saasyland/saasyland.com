import type { AbstractIntlMessages } from "use-intl"
import * as zod from "zod"

const nodeRange = zod.tuple([zod.number(), zod.number(), zod.number()])

const messages: zod.ZodType<AbstractIntlMessages> = zod.record(zod.string(), zod.union([zod.string(), zod.lazy(() => messages)]))

const text = zod.string()

export const translationsZodSchemas = {
  messages,
  nodeRange,
  text,
}
