import * as zod from "zod"

import { choiceOf, paginationSchema, searchTextField, sortingOf } from "~/src/modules/_core/utils/pagination"
import { dateRangeField } from "~/src/modules/_core/utils/zod-fields"
import { AUDIT_LOG_ACTIONS, AUDIT_LOG_SORT_COLUMNS } from "~/src/modules/audit-log/audit-log.constants"

const auditLogFilters = zod.object({
  action: zod.array(choiceOf(AUDIT_LOG_ACTIONS)).max(AUDIT_LOG_ACTIONS.length).optional(),
  actor: searchTextField.optional(),
  createdAt: dateRangeField.optional(),
  target: searchTextField.optional(),
})

const getAuditLog = paginationSchema.extend({
  filters: auditLogFilters.default({}),
  search: searchTextField.default(""),
  sorting: sortingOf(AUDIT_LOG_SORT_COLUMNS),
})

export const auditLogZodSchemas = {
  getAuditLog,
}
