import type { JSX } from "react"

import type { PendingGrid } from "~/src/modules/_core/types/pending-grid"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { PaymentsBadgePending } from "~/src/presentation/components/custom/admin/payments/payments-badge-pending"
import { PaymentsNamePending } from "~/src/presentation/components/custom/admin/payments/payments-name-pending"
import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"
import { DataGridTextPending } from "~/src/presentation/components/custom/data-grid/data-grid-text-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

import { ORDER_COLUMN_SIZES } from "~/src/presentation/styles/column-sizes/payments"

const COLUMNS: readonly PendingGrid["column"][] = [
  { cell: <PaymentsNamePending />, id: "placedAt", width: ORDER_COLUMN_SIZES.placedAt },
  { cell: <PaymentsNamePending />, id: "customer", width: ORDER_COLUMN_SIZES.customer },
  { cell: <DataGridTextPending />, id: "product", width: ORDER_COLUMN_SIZES.product },
  { cell: <Skeleton className="h-lh w-16 scale-y-70 text-sm" />, id: "totalAmount", width: ORDER_COLUMN_SIZES.totalAmount },
  { cell: <PaymentsNamePending />, id: "discount", width: ORDER_COLUMN_SIZES.discount },
  { cell: <DataGridTextPending />, id: "country", width: ORDER_COLUMN_SIZES.country },
  { cell: <PaymentsBadgePending />, id: "status", width: ORDER_COLUMN_SIZES.status },
]

export const AdminOrdersPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending />
    <DataGridPending columns={COLUMNS} isSelectable />
  </div>
)
