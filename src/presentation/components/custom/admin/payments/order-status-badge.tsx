import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { Badge } from "~/src/presentation/components/shadcn/badge"

import { ORDER_STATUS_BADGES } from "~/src/presentation/styles/classes/orders"

export const OrderStatusBadge = ({ status }: { readonly status: Order["select"]["status"] }): JSX.Element => {
  const t = useTranslations("pages.admin.orders.status")

  return <Badge variant={ORDER_STATUS_BADGES[status]}>{t(status)}</Badge>
}
