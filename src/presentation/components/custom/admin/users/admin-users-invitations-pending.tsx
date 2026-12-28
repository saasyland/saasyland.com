import type { JSX } from "react"

import type { PendingGrid } from "~/src/modules/_core/types/pending-grid"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"

import { INVITATION_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/team"

const COLUMNS: readonly PendingGrid["column"][] = [
  { cell: <Skeleton className="h-lh w-44 scale-y-70 text-sm" />, id: "email", width: INVITATION_COLUMN_SIZES.email },
  { cell: <Skeleton className="h-lh w-16 scale-y-70 text-sm" />, id: "role", width: INVITATION_COLUMN_SIZES.role },
  { cell: <Skeleton className="h-5.5 w-18 rounded-md" />, id: "status", width: INVITATION_COLUMN_SIZES.status },
  { cell: <Skeleton className="h-lh w-28 scale-y-70 text-sm" />, id: "invitedBy", width: INVITATION_COLUMN_SIZES.invitedBy },
  { cell: <Skeleton className="h-lh w-20 scale-y-70 text-sm" />, id: "sentAt", width: INVITATION_COLUMN_SIZES.date },
  { cell: <Skeleton className="h-lh w-20 scale-y-70 text-sm" />, id: "expiresAt", width: INVITATION_COLUMN_SIZES.date },
]

export const AdminUsersInvitationsPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col gap-4">
    <div className="flex justify-end">
      <Skeleton className="h-10 w-34 rounded-md" />
    </div>
    <div className="flex flex-col gap-4">
      <div>
        <Skeleton className="h-lh w-44 scale-y-70 text-title" />
        <Skeleton className="mt-0.5 h-lh w-96 max-w-full scale-y-70 text-body-sm" />
      </div>
    </div>
    <DataGridPending hasActions columns={COLUMNS} isSelectable />
  </div>
)
