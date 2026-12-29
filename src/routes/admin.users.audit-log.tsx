import type { JSX } from "react"

import { createFileRoute } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { addressRequest } from "~/src/integrations/tanstack-table/table.view"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"

import { pageHead } from "~/src/lib/seo/page-head"

import { AdminUsersAuditLogPending } from "~/src/presentation/components/custom/admin/users/admin-users-audit-log-pending"
import { AUDIT_LOG_GRID_ID, useAuditLogColumns } from "~/src/presentation/components/custom/admin/users/audit-log-columns"
import { DataGrid } from "~/src/presentation/components/custom/data-grid/data-grid"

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

export const Route = createFileRoute("/admin/users/audit-log")({
  beforeLoad: requirePermission({ auditLog: ["read"] }),
  component: AuditLogPage,

  loader: async ({ context: { queryClient, tables } }) => {
    const request = auditLogZodSchemas.getAuditLog.safeParse(addressRequest({ id: AUDIT_LOG_GRID_ID, tables }))

    if (request.success) {
      await queryClient.query({ ...getAuditLogPageQuery(request.data), staleTime: "static" })
    }
  },

  head: pageHead,
  pendingComponent: AdminUsersAuditLogPending,
  staticData: {
    namespace: NAMESPACES.PAGES.ADMIN.USERS.INDEX,
    sharedNamespaces: [NAMESPACES.PAGES.ADMIN.USERS.AUDIT_LOG, NAMESPACES.COUNTRIES],
  },
})
