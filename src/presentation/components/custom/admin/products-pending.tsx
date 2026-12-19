import type { JSX } from "react"

import { DATA_GRID_ACTIONS_SIZE } from "~/src/presentation/theme/layout"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { DataGridPending } from "~/src/presentation/components/custom/data-grid/data-grid-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page-header"

export const POLAR_PRODUCT_COLUMN_SIZES = {
  licenseKeys: 168,
  polar: 232,
  prices: 216,
  product: 288,
  revenue: 240,
  sales: 160,
  status: 144,
} as const

export const POLAR_DISCOUNT_COLUMN_SIZES = {
  amount: 168,
  code: 264,
  duration: 176,
  endsAt: 176,
  redemptions: 160,
  status: 144,
} as const

const POLAR_PRODUCT_PENDING_COLUMNS = [
  {
    cell: (
      <div className="flex flex-col">
        <Skeleton className="h-lh w-32 scale-y-70 text-sm" />
        <Skeleton className="h-lh w-48 scale-y-70 text-spec" />
      </div>
    ),
    id: "product",
    width: POLAR_PRODUCT_COLUMN_SIZES.product,
  },
  { cell: <Skeleton className="h-lh w-20 scale-y-70 text-sm" />, id: "prices", width: POLAR_PRODUCT_COLUMN_SIZES.prices },
  { cell: <Skeleton className="h-lh w-24 scale-y-70 text-sm" />, id: "licenseKeys", width: POLAR_PRODUCT_COLUMN_SIZES.licenseKeys },
  { cell: <Skeleton className="h-5.5 w-16 rounded-md" />, id: "status", width: POLAR_PRODUCT_COLUMN_SIZES.status },
  { cell: <Skeleton className="h-lh w-6 scale-y-70 text-sm" />, id: "sales", width: POLAR_PRODUCT_COLUMN_SIZES.sales },
  { cell: <Skeleton className="h-lh w-20 scale-y-70 text-sm" />, id: "revenue", width: POLAR_PRODUCT_COLUMN_SIZES.revenue },
  { cell: <Skeleton className="h-lh w-40 scale-y-70 font-mono text-spec" />, id: "polar", width: POLAR_PRODUCT_COLUMN_SIZES.polar },
] as const

export const PolarProductGridPending = (): JSX.Element => (
  <DataGridPending actionsWidth={DATA_GRID_ACTIONS_SIZE} columns={POLAR_PRODUCT_PENDING_COLUMNS} isSelectable />
)

export const AdminProductsPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending actions={1} />
    <PolarProductGridPending />
  </div>
)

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

export const PolarDiscountGridPending = (): JSX.Element => (
  <DataGridPending actionsWidth={DATA_GRID_ACTIONS_SIZE} columns={POLAR_DISCOUNT_PENDING_COLUMNS} />
)

export const AdminDiscountsPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending actions={1} />
    <PolarDiscountGridPending />
  </div>
)
