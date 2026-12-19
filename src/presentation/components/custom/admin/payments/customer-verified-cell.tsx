import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { CustomerNoAccount } from "~/src/presentation/components/custom/admin/payments/customer-no-account"

export const CustomerVerifiedCell = ({ user }: Readonly<Pick<Order["customerRow"], "user">>): JSX.Element => {
  const t = useTranslations("pages.admin.customers.table")

  if (user === null) {
    return <CustomerNoAccount />
  }

  return <span className="text-sm text-muted-foreground">{user.emailVerified ? t("yes") : t("no")}</span>
}
