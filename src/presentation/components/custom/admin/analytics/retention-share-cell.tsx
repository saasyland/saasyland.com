import type { JSX } from "react"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Order } from "~/src/modules/order/order.types"

import { useFormat } from "~/src/hooks/intl/use-format"

interface RetentionShareCellProps extends Readonly<Pick<Order["retentionRow"], "buyers">> {
  readonly share: number
}

export const RetentionShareCell = ({ buyers, share }: RetentionShareCellProps): JSX.Element => {
  const format = useFormat()

  if (buyers === 0) {
    return <span className="text-sm text-muted-foreground tabular-nums">{format.number(share)}</span>
  }

  return (
    <span className="text-sm text-foreground tabular-nums">
      {format.number(share)} <span className="text-muted-foreground">({format.number(share / buyers, I18N.FORMATS.number.percent)})</span>
    </span>
  )
}
