import * as zod from "zod"

import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import type { session } from "~/src/modules/session/session.schema"

const sessionIdInput = zod.object({
  sessionId: fieldsZodSchemas.id,
})

const sessionRefresh = zod.object({
  data: zod.object({ expiresAt: zod.date() } satisfies ColumnFields<typeof session>),
  session: zod.object({ createdAt: zod.date() } satisfies ColumnFields<typeof session>),
})

export const sessionZodSchemas = {
  sessionIdInput,
  sessionRefresh,
}
