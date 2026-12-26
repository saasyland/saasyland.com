import type { JSX } from "react"

import { PolarProductGridPending } from "~/src/presentation/components/custom/admin/products/polar-product-grid-pending"
import { PageHeaderPending } from "~/src/presentation/components/custom/page/page-header-pending"

export const AdminProductsPending = (): JSX.Element => (
  <div aria-busy="true" className="flex w-full flex-col space-y-8">
    <PageHeaderPending actions={1} />
    <PolarProductGridPending />
  </div>
)
