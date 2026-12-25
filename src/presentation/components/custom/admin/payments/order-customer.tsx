import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { cn } from "~/src/lib/cn"

import { TEXT_LINK_CLASS } from "~/src/presentation/components/custom/link-styles"

export const OrderCustomer = ({ customerId, user }: Readonly<Pick<Order["listRow"], "customerId" | "user">>): JSX.Element => {
  const t = useTranslations("pages.admin.orders.customer")

  if (user) {
    return (
      <div className="flex max-w-64 min-w-0 flex-col">
        <Link className={cn(TEXT_LINK_CLASS, "truncate")} params={{ userId: user.id }} to="/admin/users/$userId">
          {user.name}
        </Link>
        <span className="truncate text-spec text-muted-foreground">{user.email}</span>
      </div>
    )
  }

  return (
    <div className="flex max-w-64 min-w-0 flex-col">
      <span className="text-sm text-muted-foreground">{t("noAccount")}</span>
      <span className="truncate font-mono text-spec text-muted-foreground">{customerId}</span>
    </div>
  )
}
