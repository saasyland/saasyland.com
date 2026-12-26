import type { JSX } from "react"

import { PolarDiscountGridPending } from "~/src/presentation/components/custom/admin/products/polar-discount-grid-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AdminDiscountsPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending actions={1} />
    <PolarDiscountGridPending />
  </div>
)
