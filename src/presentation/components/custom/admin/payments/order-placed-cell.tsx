import type { JSX } from "react"

import { Link } from "@tanstack/react-router"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { Order } from "~/src/modules/order/order.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { TEXT_LINK_CLASS } from "~/src/presentation/styles/classes/links"

import { ROUTES } from "~/src/routes"

export const OrderPlacedCell = ({ id, placedAt }: Readonly<Pick<Order["listRow"], "id" | "placedAt">>): JSX.Element => {
  const format = useFormat()

  return (
    <Link className={cn(TEXT_LINK_CLASS, "flex min-w-0 flex-col")} params={{ orderId: id }} to={ROUTES.ADMIN.ORDERS.ORDER}>
      <span className="truncate">{format.date({ value: placedAt })}</span>
      <span className="truncate font-mono text-spec font-normal text-muted-foreground">{id}</span>
    </Link>
  )
}
