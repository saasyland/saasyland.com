export const AUDIT_LOG_ACTION = {
  BAN: "ban",
  DELETE: "delete",
  IMPERSONATE: "impersonate",
  SET_ROLE: "set-role",
  STOP_IMPERSONATING: "stop-impersonating",
  UNBAN: "unban",
} as const

export type AuditLogAction = (typeof AUDIT_LOG_ACTION)[keyof typeof AUDIT_LOG_ACTION]

export const AUDIT_LOG_ACTIONS = [
  AUDIT_LOG_ACTION.BAN,
  AUDIT_LOG_ACTION.UNBAN,
  AUDIT_LOG_ACTION.SET_ROLE,
  AUDIT_LOG_ACTION.IMPERSONATE,
  AUDIT_LOG_ACTION.STOP_IMPERSONATING,
  AUDIT_LOG_ACTION.DELETE,
] as const satisfies readonly AuditLogAction[]

export const AUDIT_LOG_SORT_COLUMNS = ["createdAt", "action"] as const

export const AUDIT_LOG_QUERY_KEYS = {
  ALL: ["audit-log"],
  LIST: ["audit-log", "getAuditLog"],
} as const
