import type * as zod from "zod"

import type { session } from "~/src/modules/session/session.schema"
import type { sessionZodSchemas } from "~/src/modules/session/session.zod"
import type { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"

export interface Session {
  select: typeof session.$inferSelect
  insert: typeof session.$inferInsert
  current: Awaited<ReturnType<typeof getCurrentSession>>
  sessionIdInput: zod.input<typeof sessionZodSchemas.sessionIdInput>
  sessionRefresh: zod.output<typeof sessionZodSchemas.sessionRefresh>
}
