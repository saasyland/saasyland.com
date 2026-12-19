import type { JSX } from "react"

import type { Order } from "~/src/modules/order/order.types"

import { CustomerNoAccount } from "~/src/presentation/components/custom/admin/payments/customer-no-account"
import { DataGridDateTimeCell } from "~/src/presentation/components/custom/data-grid/data-grid-date-time-cell"

export const CustomerSignedUpCell = ({ user }: Readonly<Pick<Order["customerRow"], "user">>): JSX.Element => {
  if (user === null) {
    return <CustomerNoAccount />
  }

  return <DataGridDateTimeCell date={user.createdAt} />
}
