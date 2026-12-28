import * as zod from "zod"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { TIMEZONES } from "~/src/modules/_core/constants/timezone"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"
import { accountZodSchemas } from "~/src/modules/account/account.zod"
import { USER } from "~/src/modules/user/user.constants"
import type { user } from "~/src/modules/user/user.schema"

const userIdInput = zod.object({ userId: fieldsZodSchemas.id })

const banUser = userIdInput
  .extend({ banReason: zod.string().trim().max(USER.BAN_REASON_MAX_LENGTH).optional() } satisfies ColumnFields<typeof user>)
  .extend({ banExpiresIn: zod.int().positive().optional() })

const confirmAccountDeletion = zod.object({
  token: zod.string().min(ZOD_FIELDS.MIN_LENGTH),
})

const createUser = zod
  .object({ email: authZodSchemas.email, name: authZodSchemas.name, role: authZodSchemas.role } satisfies ColumnFields<typeof user>)
  .extend({ password: authZodSchemas.strictPassword })

const userFilters = zod.object({
  createdAt: fieldsZodSchemas.dateRange.optional(),
  emailVerified: paginationZodSchemas.flagFilter.optional(),
  role: paginationZodSchemas.choicesFilter(AUTH.ROLES).optional(),
  status: paginationZodSchemas.choicesFilter(USER.STATUSES).optional(),
  timezone: paginationZodSchemas.choicesFilter(TIMEZONES.map(({ iana }) => iana)).optional(),
  twoFactorEnabled: paginationZodSchemas.flagFilter.optional(),
  updatedAt: fieldsZodSchemas.dateRange.optional(),
  user: paginationZodSchemas.searchText.optional(),
})

const getUsers = paginationZodSchemas.gridRequest.extend({
  filters: userFilters.default({}),
  sorting: paginationZodSchemas.sorting(USER.SORT_COLUMNS),
})

const requestAccountDeletion = accountZodSchemas.passwordInput.partial().extend({ callbackURL: authZodSchemas.callbackPath })

const setUserPassword = accountZodSchemas.setPassword.extend(userIdInput.shape)

const setUserRole = userIdInput.extend({ role: authZodSchemas.role } satisfies ColumnFields<typeof user>)

const updatePreferences = zod.object({ timezone: zod.enum(TIMEZONES.map(({ iana }) => iana)) } satisfies ColumnFields<typeof user>)

const renameUser = accountZodSchemas.changeName.extend(userIdInput.shape)

export const userZodSchemas = {
  banUser,
  confirmAccountDeletion,
  createUser,
  getUsers,
  renameUser,
  requestAccountDeletion,
  setUserPassword,
  setUserRole,
  updatePreferences,
  userIdInput,
}
