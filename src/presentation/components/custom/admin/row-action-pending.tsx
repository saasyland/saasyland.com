import type { JSX } from "react"

import { IconPending } from "~/src/presentation/components/custom/admin/icon-pending"

export const RowActionPending = (): JSX.Element => (
  <div className="flex justify-end p-2">
    <IconPending />
  </div>
)
