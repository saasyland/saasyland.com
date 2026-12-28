import type { JSX } from "react"

import type { Order } from "~/src/modules/order/order.types"

import { useFormat } from "~/src/hooks/intl/use-format"

export const MoneyAmount = ({ money }: { readonly money: Order["money"] }): JSX.Element => {
  const format = useFormat()

  return <span className="tabular-nums">{format.currency(money)}</span>
}
