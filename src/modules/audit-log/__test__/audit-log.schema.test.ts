import { getTableConfig } from "drizzle-orm/sqlite-core"
import { describe, expect, it } from "vite-plus/test"

import { DEFAULT_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { auditLog } from "~/src/modules/audit-log/audit-log.schema"
import { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"

describe("audit log schema", () => {
  it("keeps every entry when the accounts it names are deleted", () => {
    expect(getTableConfig(auditLog).foreignKeys).toStrictEqual([])
  })

  it("names the actions with these values", () => {
    expect(AUDIT_LOG_ACTION).toStrictEqual({
      ASSIGN_LICENSE: "assign-licence",
      BAN: "ban",
      CREATE: "create",
      DELETE: "delete",
      IMPERSONATE: "impersonate",
      INVITE: "invite",
      REFUND: "refund",
      REPLACE_LICENSE_KEY: "replace-licence-key",
      RESEND_PURCHASE_CONFIRMATION: "resend-purchase-confirmation",
      REVOKE_INVITATION: "revoke-invitation",
      REVOKE_LICENSE: "revoke-licence",
      REVOKE_SESSION: "revoke-session",
      REVOKE_SESSIONS: "revoke-sessions",
      SEND_NEWSLETTER: "send-newsletter",
      SET_PASSWORD: "set-password",
      SET_ROLE: "set-role",
      STOP_IMPERSONATING: "stop-impersonating",
      UNBAN: "unban",
      UPDATE: "update",
      UPDATE_BUSINESS_PROFILE: "update-business-profile",
    })
  })

  it("takes a page of entries filtered by the actions it knows and sorted by the columns it sorts", () => {
    expect(auditLogZodSchemas.getAuditLog.parse({})).toStrictEqual({
      filters: {},
      pageIndex: 0,
      pageSize: DEFAULT_PAGE_SIZE,
      search: "",
      sorting: [],
    })
    expect(auditLogZodSchemas.getAuditLog.safeParse({ filters: { action: ["ban", "unban"] } }).success).toBe(true)
    expect(auditLogZodSchemas.getAuditLog.safeParse({ filters: { action: ["login"] } }).success).toBe(false)
    expect(auditLogZodSchemas.getAuditLog.safeParse({ sorting: [{ desc: true, id: "actor" }] }).success).toBe(false)
  })
})
