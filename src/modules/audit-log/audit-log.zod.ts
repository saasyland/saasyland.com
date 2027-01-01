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

const adminCall = zod.object({ action: zod.enum(AUDIT_LOG.ACTIONS) } satisfies ColumnFields<typeof auditLog>).extend({ actor: withUser })

const adminRequest = zod
  .object({ banReason: zod.string().optional(), role: zod.string().optional() } satisfies ColumnFields<typeof auditLog>)
  .extend({ userId: zod.string() })

const temporarilyBanned = zod.object({ banExpires: zod.date() } satisfies ColumnFields<typeof user>)

const temporaryBan = zod
  .object({ action: zod.literal(AUDIT_LOG.ACTION.BAN) } satisfies ColumnFields<typeof auditLog>)
  .extend({ returned: zod.object({ user: temporarilyBanned }) })

export const auditLogZodSchemas = {
  account,
  adminCall,
  adminRequest,
  callbackParams,
  endedSession,
  errorRedirect,
  getAuditLog,
  impersonator,
  temporaryBan,
  withUser,
}
