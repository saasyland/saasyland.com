import type { JSX } from "react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Order } from "~/src/modules/order/order.types"

import { useFormat } from "~/src/hooks/intl/use-format"

export const RetentionMonthCell = ({ month }: Readonly<Pick<Order["retentionRow"], "month">>): JSX.Element => {
  const format = useFormat()

  return <span className="text-sm text-foreground">{format.date({ format: I18N.FORMATS.dateTime.calendarMonthLong, value: month })}</span>
}
