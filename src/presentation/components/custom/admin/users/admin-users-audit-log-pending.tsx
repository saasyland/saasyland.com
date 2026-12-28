import type { JSX } from "react"

import type { PendingGrid } from "~/src/modules/_core/types/pending-grid"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { AuditLogAccountPending } from "~/src/presentation/components/custom/admin/users/audit-log-account-pending"
import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"

import { AUDIT_LOG_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/users"

const COLUMNS: readonly PendingGrid["column"][] = [
  { cell: <Skeleton className="h-lh w-36 scale-y-70 text-sm" />, id: "createdAt", width: AUDIT_LOG_COLUMN_SIZES.createdAt },
  { cell: <Skeleton className="h-5.5 w-24 rounded-md" />, id: "action", width: AUDIT_LOG_COLUMN_SIZES.action },
  { cell: <AuditLogAccountPending />, id: "actor", width: AUDIT_LOG_COLUMN_SIZES.account },
  { cell: <AuditLogAccountPending />, id: "target", width: AUDIT_LOG_COLUMN_SIZES.account },
  { cell: <Skeleton className="h-lh w-32 scale-y-70 text-sm" />, id: "details", width: AUDIT_LOG_COLUMN_SIZES.details },
]

export const AdminUsersAuditLogPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col gap-4">
    <div>
      <Skeleton className="h-lh w-32 scale-y-70 text-title" />
      <Skeleton className="mt-0.5 h-lh w-96 max-w-full scale-y-70 text-body-sm" />
    </div>
    <DataGridPending columns={COLUMNS} isSelectable />
  </div>
)
