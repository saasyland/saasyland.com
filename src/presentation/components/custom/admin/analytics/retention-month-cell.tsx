import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

export const RetentionMonthCell = ({ month }: Readonly<Pick<Order["retentionRow"], "month">>): JSX.Element => {
  const format = useFormatter()

  return <span className="text-sm text-foreground">{format.dateTime(month, "calendarMonth", { month: "long", year: "numeric" })}</span>
}
