import * as zod from "zod"

import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

const sessionIdInput = zod.object({
  sessionId: fieldsZodSchemas.id,
})

export const sessionZodSchemas = {
  sessionIdInput,
}
