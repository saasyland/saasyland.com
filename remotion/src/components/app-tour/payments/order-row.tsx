import type { ComponentProps } from "react"

import { useCurrentFrame } from "remotion"
import { useFormatter, useTranslations } from "use-intl/react"

import { isRowHovered } from "../../../lib/app-tour"
import { ago } from "../../../lib/app-tour-calendar"
import { ORDER_STATUS, type Order } from "../../../lib/app-tour-orders"
import { cn } from "../../../lib/cn"
import { Badge } from "../badge"
import { GridCells } from "../grid-cells"
import { TwoLines } from "../two-lines"

const BADGES = { [ORDER_STATUS.PAID]: "accent", [ORDER_STATUS.PARTLY]: "warning", [ORDER_STATUS.REFUNDED]: "destructive" } as const

const HOURS_SINCE_FIRST = 2
const HOURS_APART = 5

interface OrderRowProps extends ComponentProps<typeof GridCells> {
  readonly index: number
  readonly order: Order
}

export function OrderRow({ className, index, order, ...props }: Readonly<OrderRowProps>) {
  const t = useTranslations()
  const format = useFormatter()
  const frame = useCurrentFrame()
  const placedAt = ago({ days: order.days, hours: HOURS_SINCE_FIRST + index * HOURS_APART })

  return (
    <GridCells className={cn({ "bg-muted/50": isRowHovered({ frame, row: index }) }, className)} {...props}>
      <TwoLines
        isMono
        primary={format.dateTime(placedAt, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })}
        secondary={`${order.id}…`}
      />
      <TwoLines primary={order.name} secondary={order.email} />
      <span className="text-body-sm">{t(`components.custom.pricing.tiers.${order.tier}.name`)}</span>
      <span className="text-right text-body-sm font-medium tabular-nums">
        {format.number(order.amount, { currency: "USD", maximumFractionDigits: 2, minimumFractionDigits: 2, style: "currency" })}
      </span>
      <span>
        <Badge variant={BADGES[order.status]}>{t(`pages.admin.orders.status.${order.status}`)}</Badge>
      </span>
    </GridCells>
  )
}
