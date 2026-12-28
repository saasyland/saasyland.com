import type { JSX } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { useTranslations } from "use-intl"

import type { Currency } from "~/src/modules/_core/types/currency"
import type { Order } from "~/src/modules/order/order.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailDetail } from "~/src/presentation/emails/_components/email-detail"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

interface UnmatchedOrderAlertEmailProps {
  readonly amount: number
  readonly currency: Currency["code"]
  readonly customer: Pick<models.OrderCustomer, "email" | "name">
  readonly orderId: Order["select"]["id"]
  readonly orderedAt: Date
  readonly polarUrl: string
  readonly tierName: string
}

export const UnmatchedOrderAlertEmail = ({
  amount,
  currency,
  customer,
  orderId,
  orderedAt,
  polarUrl,
  tierName,
}: UnmatchedOrderAlertEmailProps): JSX.Element => {
  const t = useTranslations("emails.unmatched-order-alert-email")
  const format = useFormat()

  return (
    <EmailLayout preview={t("preview", { tier: tierName })}>
      <EmailHeading>{t("heading")}</EmailHeading>
      <EmailText>{t("intro", { tier: tierName })}</EmailText>
      <EmailDetail label={t("details.order")}>{orderId}</EmailDetail>
      <EmailDetail label={t("details.date")}>{format.date({ value: orderedAt })}</EmailDetail>
      <EmailDetail label={t("details.tier")}>{tierName}</EmailDetail>
      <EmailDetail label={t("details.amount")}>{format.currency({ amount, currency })}</EmailDetail>
      <EmailDetail label={t("details.email")}>{customer.email ?? t("notGiven")}</EmailDetail>
      <EmailDetail label={t("details.name")}>{customer.name ?? t("notGiven")}</EmailDetail>
      <EmailButton className="mt-3" href={polarUrl}>
        {t("open")}
      </EmailButton>
      <EmailText variant="footer">{t("recovery")}</EmailText>
    </EmailLayout>
  )
}
