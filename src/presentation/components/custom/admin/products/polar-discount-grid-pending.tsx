import type { JSX } from "react"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { POLAR_DISCOUNT_COLUMN_SIZES } from "~/src/presentation/components/custom/admin/products/products-column-sizes"
import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"

const POLAR_DISCOUNT_PENDING_COLUMNS = [
  {
    cell: (
      <div className="flex flex-col">
        <Skeleton className="h-lh w-28 scale-y-70 font-mono text-sm" />
        <Skeleton className="h-lh w-40 scale-y-70 text-spec" />
      </div>
    ),
    id: "code",
    width: POLAR_DISCOUNT_COLUMN_SIZES.code,
  },
  { cell: <Skeleton className="h-lh w-12 scale-y-70 text-sm" />, id: "amount", width: POLAR_DISCOUNT_COLUMN_SIZES.amount },
  { cell: <Skeleton className="h-lh w-20 scale-y-70 text-sm" />, id: "duration", width: POLAR_DISCOUNT_COLUMN_SIZES.duration },
  { cell: <Skeleton className="h-lh w-16 scale-y-70 text-sm" />, id: "redemptions", width: POLAR_DISCOUNT_COLUMN_SIZES.redemptions },
  { cell: <Skeleton className="h-lh w-24 scale-y-70 text-sm" />, id: "endsAt", width: POLAR_DISCOUNT_COLUMN_SIZES.endsAt },
  { cell: <Skeleton className="h-5.5 w-16 rounded-md" />, id: "status", width: POLAR_DISCOUNT_COLUMN_SIZES.status },
] as const

export const PolarDiscountGridPending = (): JSX.Element => <DataGridPending hasActions columns={POLAR_DISCOUNT_PENDING_COLUMNS} />
