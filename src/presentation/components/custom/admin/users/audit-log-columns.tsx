import { useMemo } from "react"

import { createColumnHelper } from "@tanstack/react-table"
import { useTranslations } from "use-intl/react"

import { DATA_GRID_FILTER, DATA_GRID_PIN } from "~/src/integrations/tanstack-table/table.constants"
import type { DataGridFeatures } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridColumn } from "~/src/integrations/tanstack-table/table.types"

import { AUDIT_LOG_ACTIONS, AUDIT_LOG_ACTION_TARGETS, AUDIT_LOG_TARGET } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"

import { useAuditLogDetails } from "~/src/hooks/use-audit-log-details"

import { accountText } from "~/src/lib/admin/account-text"

import { AuditLogAccount } from "~/src/presentation/components/custom/admin/users/audit-log-account"
import { AuditLogActionBadge } from "~/src/presentation/components/custom/admin/users/audit-log-action-badge"
import { AuditLogDetailsCell } from "~/src/presentation/components/custom/admin/users/audit-log-details-cell"
import { AuditLogItem } from "~/src/presentation/components/custom/admin/users/audit-log-item"
import { AuditLogTimeCell } from "~/src/presentation/components/custom/admin/users/audit-log-time-cell"
import { DataGridCountryCell } from "~/src/presentation/components/custom/data-grid/data-grid-country-cell"

import { AUDIT_LOG_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/users"

type AuditLogRow = AuditLog["listRow"]

export const AUDIT_LOG_GRID_ID = "audit-log"

const columnHelper = createColumnHelper<DataGridFeatures, AuditLogRow>()

export const useAuditLogColumns = (): DataGridColumn<AuditLogRow>[] => {
  const t = useTranslations()
  const auditLogDetails = useAuditLogDetails()

  return useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("createdAt", {
          cell: ({ getValue }) => <AuditLogTimeCell createdAt={getValue()} />,
          header: t("pages.admin.users.audit-log.table.headers.createdAt"),
          meta: { filter: { kind: DATA_GRID_FILTER.DATE_RANGE }, pinned: DATA_GRID_PIN.START },
          size: AUDIT_LOG_COLUMN_SIZES.createdAt,
        }),
        columnHelper.accessor("action", {
          cell: ({ getValue }) => <AuditLogActionBadge action={getValue()} />,
          header: t("pages.admin.users.audit-log.table.headers.action"),
          meta: {
            export: ({ action }) => t(`pages.admin.users.audit-log.actions.${action}`),

            filter: {
              kind: DATA_GRID_FILTER.MULTI_SELECT,
              options: AUDIT_LOG_ACTIONS.map((value) => ({ label: t(`pages.admin.users.audit-log.actions.${value}`), value })),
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
            filter: { kind: DATA_GRID_FILTER.TEXT },
          },
          size: AUDIT_LOG_COLUMN_SIZES.account,
        }),
        columnHelper.accessor("targetId", {
          cell: ({ row }) => {
            const kind = AUDIT_LOG_ACTION_TARGETS[row.original.action]

            if (kind === AUDIT_LOG_TARGET.ACCOUNT) {
              return <AuditLogAccount account={row.original.target} accountId={row.original.targetId} />
            }

            return <AuditLogItem itemId={row.original.targetId} kind={kind} />
          },

          enableSorting: false,
          header: t("pages.admin.users.audit-log.table.headers.target"),
          id: "target",
          meta: {
            export: ({ target, targetId }) => (target ? accountText(target) : targetId),
            filter: { kind: DATA_GRID_FILTER.TEXT },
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
