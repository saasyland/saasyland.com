import type { JSX } from "react"

import type { PendingGrid } from "~/src/modules/_core/types/pending-grid"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PaymentsNamePending } from "~/src/presentation/components/custom/admin/payments/payments-name-pending"
import { CustomerMachinesPending } from "~/src/presentation/components/custom/admin/users/customer-machines-pending"
import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"
import { DataGridTextPending } from "~/src/presentation/components/custom/data-grid/data-grid-text-pending"

import { CUSTOMER_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/payments"

const COLUMNS: readonly PendingGrid["column"][] = [
  { cell: <PaymentsNamePending />, id: "customer", width: CUSTOMER_COLUMN_SIZES.customer },
  { cell: <DataGridTextPending />, id: "signedUpAt", width: CUSTOMER_COLUMN_SIZES.signedUpAt },
  { cell: <Skeleton className="h-lh w-6 scale-y-70 text-sm" />, id: "orders", width: CUSTOMER_COLUMN_SIZES.orders },
  { cell: <Skeleton className="h-lh w-20 scale-y-70 text-sm" />, id: "revenue", width: CUSTOMER_COLUMN_SIZES.revenue },
  { cell: <DataGridTextPending />, id: "lastOrderAt", width: CUSTOMER_COLUMN_SIZES.lastOrderAt },
  { cell: <CustomerMachinesPending />, id: "machines", width: CUSTOMER_COLUMN_SIZES.machines },
]

export const AdminCustomersPending = (): JSX.Element => (
  <div aria-busy="true" className="flex min-h-0 w-full flex-1 flex-col gap-4">
    <Skeleton className="h-lh w-96 max-w-full scale-y-70 text-sm" />
    <DataGridPending columns={COLUMNS} isSelectable />
  </div>
)
