import { useCallback } from "react"

import { useTranslations } from "use-intl/react"

import { isRole } from "~/src/integrations/better-auth/auth.roles"

import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

type AuditLogDetailsEntry = Pick<AuditLog["listRow"], "action" | "banExpiresAt" | "banReason" | "role">

export const useAuditLogDetails = (): ((entry: AuditLogDetailsEntry) => readonly string[]) => {
  const t = useTranslations("pages.admin.users")

  return useCallback(
    ({ action, banExpiresAt, banReason, role }: AuditLogDetailsEntry): readonly string[] => {
      if (action === AUDIT_LOG_ACTION.BAN) {
        const reason = banReason ?? t("audit-log.details.noReason")

        if (banExpiresAt === null) {
          return [reason, t("audit-log.details.permanent")]
        }

        return [reason, t("audit-log.details.until", { value: banExpiresAt })]
      }

      if (role === null) {
        return []
      }

      return [t("audit-log.details.role", { role: isRole(role) ? t(`filters.role.options.${role}`) : role })]
    },
    [t],
  )
}
