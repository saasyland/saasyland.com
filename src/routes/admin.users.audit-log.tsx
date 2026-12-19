import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"

import { dataGridPageSize } from "~/src/hooks/use-data-grid-preferences"

import { pageHead } from "~/src/lib/seo"

import { AdminUsersAuditLogPending } from "~/src/presentation/components/custom/admin/users/admin-users-audit-log-pending"
import { AUDIT_LOG_GRID_ID, useAuditLogColumns } from "~/src/presentation/components/custom/admin/users/audit-log-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid"

import { ROUTES } from "~/src/routes"

const AuditLogPage = (): JSX.Element => {
  const t = useTranslations("pages.admin.users.audit-log")
  const columns = useAuditLogColumns()

  return (
    <section aria-labelledby="audit-log" className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <div>
        <h2 className="text-title text-foreground" id="audit-log">
          {t("title")}
        </h2>
        <p className="mt-0.5 text-body-sm text-muted-foreground">{t("description")}</p>
      </div>
      <DataGrid
        columns={columns}
        empty={t("empty")}
        emptyDescription={t("emptyDescription")}
        id={AUDIT_LOG_GRID_ID}
        label={t("title")}
        query={(request) => getAuditLogPageQuery(auditLogZodSchemas.getAuditLog.parse(request))}
        search={t("search")}
        selectable
      />
    </section>
  )
}

const NAMESPACE = "pages.admin.users"
const NAMESPACES = [NAMESPACE, "pages.admin.users.audit-log", "countries"] as const

const PERMISSION: Permission = { auditLog: ["read"] }

export const Route = createFileRoute("/admin/users/audit-log")({
  beforeLoad: requirePermission(PERMISSION),
  component: AuditLogPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const pageSize = dataGridPageSize(AUDIT_LOG_GRID_ID)
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: NAMESPACES, queryClient: context.queryClient }),
      context.queryClient.query({ ...getAuditLogPageQuery({ pageSize }), staleTime: "static" }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.ADMIN.USERS.AUDIT_LOG),
  pendingComponent: AdminUsersAuditLogPending,
  staticData: { namespaces: NAMESPACES, permission: PERMISSION },
})
