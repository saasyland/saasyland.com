import type { JSX } from "react"

import type { PendingGrid } from "~/src/modules/_core/types/pending-grid"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { UserCellPending } from "~/src/presentation/components/custom/admin/users/user-cell-pending"
import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"

import { USER_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/users"

const COLUMNS: readonly PendingGrid["column"][] = [
  { cell: <UserCellPending />, id: "user", width: USER_COLUMN_SIZES.user },
  { cell: <Skeleton className="h-lh w-16 scale-y-70 text-sm" />, id: "role", width: USER_COLUMN_SIZES.role },
  { cell: <Skeleton className="h-5.5 w-16 rounded-md" />, id: "status", width: USER_COLUMN_SIZES.status },
  { cell: <Skeleton className="h-lh w-8 scale-y-70 text-sm" />, id: "emailVerified", width: USER_COLUMN_SIZES.emailVerified },
  { cell: <Skeleton className="h-lh w-36 scale-y-70 text-sm" />, id: "createdAt", width: USER_COLUMN_SIZES.createdAt },
]

export const AdminUsersAllPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col gap-4">
    <div className="flex justify-end">
      <Skeleton className="h-10 w-25 rounded-md" />
    </div>
    <DataGridPending hasActions columns={COLUMNS} isSelectable />
  </div>
)
