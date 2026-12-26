import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Order } from "~/src/modules/order/order.types"

import { AnchorButton } from "~/src/presentation/components/shadcn/button/anchor-button"

export const OrderInvoice = ({ invoiceUrl = "" }: Readonly<Pick<Order["polarOrder"], "invoiceUrl">>): JSX.Element => {
  const t = useTranslations("pages.admin.orders.detail.polar")

  if (invoiceUrl !== "") {
    return (
      <AnchorButton className="w-fit" href={invoiceUrl} rel="noreferrer" size="sm" target="_blank" variant="outline">
        {t("invoice")}
      </AnchorButton>
    )
  }

  return <p className="text-sm text-muted-foreground">{t("noInvoice")}</p>
}
