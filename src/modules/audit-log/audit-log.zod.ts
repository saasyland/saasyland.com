import * as zod from "zod"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { paginationZodSchemas } from "~/src/modules/_core/zod/pagination"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import type { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import type { user } from "~/src/modules/user/user.schema"

const auditLogFilters = zod.object({
  action: paginationZodSchemas.choicesFilter(AUDIT_LOG.ACTIONS).optional(),
  actor: paginationZodSchemas.searchText.optional(),
  createdAt: fieldsZodSchemas.dateRange.optional(),
  target: paginationZodSchemas.searchText.optional(),
})

const getAuditLog = paginationZodSchemas.gridRequest.extend({
  filters: auditLogFilters.default({}),
  sorting: paginationZodSchemas.sorting(AUDIT_LOG.SORT_COLUMNS),
})

const account = zod.object({ email: authZodSchemas.accountEmail, name: zod.string() } satisfies ColumnFields<typeof user>)

const callbackParams = zod.object({ id: zod.string() } satisfies ColumnFields<typeof user>)

const errorRedirect = zod.string().regex(/[?&]error=/u)

const endedSession = zod.object({ expiresAt: zod.date(), impersonatedBy: zod.string().nullable(), userId: zod.string() })

const impersonator = zod.object({ session: zod.object({ impersonatedBy: zod.string() }) })

const withUser = zod.object({ user: zod.object({ id: zod.string() } satisfies ColumnFields<typeof user>) })

const impersonation = withUser.extend(impersonator.shape)

const target = zod.object({ userId: zod.string() })

const ban = zod.object({ banReason: zod.string().optional() } satisfies ColumnFields<typeof user>)

const updateUser = target.extend({ data: zod.looseObject({ banned: zod.boolean().optional() } satisfies ColumnFields<typeof user>) })

const updatedBan = zod.object({ data: ban })

const auditedUser = zod
  .object({ banExpires: zod.date().nullable() } satisfies ColumnFields<typeof user>)
  .extend({ role: zod.string() } satisfies ColumnFields<typeof auditLog>)

const withAuditedUser = zod.object({ user: auditedUser })

export const auditLogZodSchemas = {
  account,
  auditedUser,
  ban,
  callbackParams,
  endedSession,
  errorRedirect,
  getAuditLog,
  impersonation,
  impersonator,
  target,
  updateUser,
  updatedBan,
  withAuditedUser,
  withUser,
}
