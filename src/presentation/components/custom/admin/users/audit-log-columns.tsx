import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

import { useAuditLogDetails } from "~/src/hooks/admin/use-audit-log-details"

import { accountText } from "~/src/lib/admin/account-text"

import { AuditLogAccount } from "~/src/presentation/components/custom/admin/users/audit-log-account"
import { AuditLogActionBadge } from "~/src/presentation/components/custom/admin/users/audit-log-action-badge"
import { AuditLogDetailsCell } from "~/src/presentation/components/custom/admin/users/audit-log-details-cell"
import { AuditLogItem } from "~/src/presentation/components/custom/admin/users/audit-log-item"
import { AuditLogTimeCell } from "~/src/presentation/components/custom/admin/users/audit-log-time-cell"
import { DataGridCountryCell } from "~/src/presentation/components/custom/data-grid/data-grid-country-cell"

import { AUDIT_LOG_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/users"

export const AUDIT_LOG_GRID_ID = "audit-log"

const columnHelper = createColumnHelper<Table["features"], AuditLog["listRow"]>()

export const useAuditLogColumns = (): Table<AuditLog["listRow"]>["columnDef"][] => {
  const t = useTranslations()
  const auditLogDetails = useAuditLogDetails()

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("createdAt", {
          cell: ({ getValue }) => <AuditLogTimeCell createdAt={getValue()} />,
          header: t("pages.admin.users.audit-log.table.headers.createdAt"),
          meta: { filter: { kind: TABLE.FILTER.DATE_RANGE }, pinned: TABLE.PIN.START },
          size: AUDIT_LOG_COLUMN_SIZES.createdAt,
        }),
        columnHelper.accessor("action", {
          cell: ({ getValue }) => <AuditLogActionBadge action={getValue()} />,
          header: t("pages.admin.users.audit-log.table.headers.action"),
          meta: {
            export: ({ action }) => t(`pages.admin.users.audit-log.actions.${action}`),

            filter: {
              kind: TABLE.FILTER.MULTI_SELECT,
              options: AUDIT_LOG.ACTIONS.map((value) => ({ label: t(`pages.admin.users.audit-log.actions.${value}`), value })),
            },
          },
          size: AUDIT_LOG_COLUMN_SIZES.action,
        }),
        columnHelper.accessor("actorId", {
          cell: ({ getValue, row }) => <AuditLogAccount account={row.original.actor} accountId={getValue()} />,
          enableSorting: false,
          header: t("pages.admin.users.audit-log.table.headers.actor"),
          id: "actor",
          meta: {
            export: ({ actor, actorId }) => (actor ? accountText(actor) : actorId),
            filter: { kind: TABLE.FILTER.TEXT },
          },
          size: AUDIT_LOG_COLUMN_SIZES.account,
        }),
        columnHelper.accessor("targetId", {
          cell: ({ row }) => {
            const kind = AUDIT_LOG.ACTION_TARGETS[row.original.action]

            if (kind === AUDIT_LOG.TARGET.ACCOUNT) {
              return <AuditLogAccount account={row.original.target} accountId={row.original.targetId} />
            }

            return <AuditLogItem itemId={row.original.targetId} kind={kind} />
          },

          enableSorting: false,
          header: t("pages.admin.users.audit-log.table.headers.target"),
          id: "target",
          meta: {
            export: ({ target, targetId }) => (target ? accountText(target) : targetId),
            filter: { kind: TABLE.FILTER.TEXT },
          },
          size: AUDIT_LOG_COLUMN_SIZES.account,
        }),
        columnHelper.accessor("action", {
          cell: ({ row }) => (
            <AuditLogDetailsCell
              action={row.original.action}
              banExpiresAt={row.original.banExpiresAt}
              banReason={row.original.banReason}
              role={row.original.role}
            />
          ),

          enableSorting: false,
          header: t("pages.admin.users.audit-log.table.headers.details"),
          id: "details",
          meta: { export: (entry) => auditLogDetails(entry).join(" · ") },
          size: AUDIT_LOG_COLUMN_SIZES.details,
        }),
        columnHelper.accessor("country", {
          cell: ({ getValue }) => (
            <DataGridCountryCell country={getValue() ?? ""} fallback={t("pages.admin.users.audit-log.table.noCountry")} />
          ),

          enableSorting: false,
          header: t("pages.admin.users.audit-log.table.headers.country"),
          meta: { export: ({ country }) => country ?? "", hidden: true },
          size: AUDIT_LOG_COLUMN_SIZES.country,
        }),
      ]),
    [auditLogDetails, t],
  )
}
