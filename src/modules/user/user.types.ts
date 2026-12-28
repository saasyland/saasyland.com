import type * as zod from "zod"

import type { searchZodSchemas } from "~/src/modules/_core/zod/search"
import type { timeSeriesZodSchemas } from "~/src/modules/_core/zod/time-series"
import type { USER } from "~/src/modules/user/user.constants"
import type { user } from "~/src/modules/user/user.schema"
import type { userZodSchemas } from "~/src/modules/user/user.zod"

export interface User {
  select: typeof user.$inferSelect
  insert: typeof user.$inferInsert
  status: (typeof USER.STATUSES)[number]
  userFilters: zod.output<typeof userZodSchemas.getUsers>["filters"]
  banUser: zod.input<typeof userZodSchemas.banUser>
  confirmAccountDeletion: zod.input<typeof userZodSchemas.confirmAccountDeletion>
  createUser: zod.input<typeof userZodSchemas.createUser>
  getUsers: zod.input<typeof userZodSchemas.getUsers>
  getUserSignups: zod.input<typeof timeSeriesZodSchemas.period>
  renameUser: zod.input<typeof userZodSchemas.renameUser>
  requestAccountDeletion: zod.input<typeof userZodSchemas.requestAccountDeletion>
  searchUsers: zod.input<typeof searchZodSchemas.search>
  setUserPassword: zod.input<typeof userZodSchemas.setUserPassword>
  setUserRole: zod.input<typeof userZodSchemas.setUserRole>
  updatePreferences: zod.input<typeof userZodSchemas.updatePreferences>
  userIdInput: zod.input<typeof userZodSchemas.userIdInput>
}
