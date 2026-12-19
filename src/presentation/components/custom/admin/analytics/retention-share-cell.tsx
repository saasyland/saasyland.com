import type { JSX } from "react"

import { useFormatter } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

interface RetentionShareCellProps extends Readonly<Pick<Order["retentionRow"], "buyers">> {
  readonly share: number
}

export const RetentionShareCell = ({ buyers, share }: RetentionShareCellProps): JSX.Element => {
  const format = useFormatter()

  if (buyers === 0) {
    return <span className="text-sm text-muted-foreground tabular-nums">{format.number(share)}</span>
  }

  return (
    <span className="text-sm text-foreground tabular-nums">
      {format.number(share)} <span className="text-muted-foreground">({format.number(share / buyers, { style: "percent" })})</span>
    </span>
  )
}
