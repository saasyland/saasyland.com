import * as zod from "zod"

import { idField } from "~/src/modules/_core/utils/zod-fields"

const sessionIdInput = zod.object({
  sessionId: idField,
})

const userIdInput = zod.object({
  userId: idField,
})

export const sessionZodSchemas = {
  listUserSessions: userIdInput,
  revokeSession: sessionIdInput,
  revokeUserSession: sessionIdInput,
  revokeUserSessions: userIdInput,
}
