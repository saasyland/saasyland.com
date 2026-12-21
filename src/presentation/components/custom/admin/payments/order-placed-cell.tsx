import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { cn } from "~/src/lib/cn"

import { TEXT_LINK_CLASS } from "~/src/presentation/components/custom/link-styles"

export const OrderPlacedCell = ({ id, placedAt }: Readonly<Pick<Order["listRow"], "id" | "placedAt">>): JSX.Element => {
  const t = useTranslations("dates")

  return (
    <Link className={cn(TEXT_LINK_CLASS, "flex min-w-0 flex-col")} params={{ orderId: id }} to="/admin/orders/$orderId">
      <span className="truncate">{t("dateTime", { value: placedAt })}</span>
      <span className="truncate font-mono text-spec font-normal text-muted-foreground">{id}</span>
    </Link>
  )
}
