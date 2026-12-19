import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { OrderDispute } from "~/src/presentation/components/custom/admin/payments/order-dispute"

export const OrderDisputesList = ({ disputes }: { readonly disputes: readonly Order["dispute"][] }): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.disputes")

  if (disputes.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("none")}</p>
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y divide-border">
        {disputes.map((dispute) => (
          <OrderDispute dispute={dispute} key={dispute.id} />
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">{t("licence")}</p>
    </div>
  )
}
