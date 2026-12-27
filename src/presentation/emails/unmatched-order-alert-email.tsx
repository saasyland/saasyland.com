import type { JSX } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { Section, Text } from "react-email"
import { createFormatter, createTranslator } from "use-intl"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { CurrencyCode } from "~/src/modules/_core/constants/currency"
import { EMAIL_DATE_TIME_FORMAT } from "~/src/modules/_core/constants/email"
import type { Order } from "~/src/modules/order/order.types"

import type emailMessages from "~/messages/en-US/emails.unmatched-order-alert-email.json"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const UNMATCHED_ORDER_ALERT_EMAIL_NAMESPACE = "emails.unmatched-order-alert-email"

const DETAILS = ["order", "date", "tier", "amount", "email", "name"] as const

type Detail = (typeof DETAILS)[number]

interface UnmatchedOrderAlertEmailProps {
  readonly amount: number
  readonly currency: CurrencyCode
  readonly customer: Pick<models.OrderCustomer, "email" | "name">
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly orderId: Order["select"]["id"]
  readonly orderedAt: Date
  readonly polarUrl: string
  readonly tierName: string
}

export const UnmatchedOrderAlertEmail = ({
  amount,
  currency,
  customer,
  locale,
  messages,
  orderId,
  orderedAt,
  polarUrl,
  tierName,
}: Readonly<UnmatchedOrderAlertEmailProps>): JSX.Element => {
  const format = createFormatter({ formats: I18N.FORMATS, locale, timeZone: I18N.DEFAULT_TIMEZONE })
  const t = createTranslator({
    locale,
    messages: { emails: { "unmatched-order-alert-email": messages } },
    namespace: UNMATCHED_ORDER_ALERT_EMAIL_NAMESPACE,
  })

  const values: Record<Detail, string> = {
    amount: format.number(amount, { currency, style: "currency" }),
    date: format.dateTime(orderedAt, EMAIL_DATE_TIME_FORMAT),
    email: customer.email ?? t("notGiven"),
    name: customer.name ?? t("notGiven"),
    order: orderId,
    tier: tierName,
  }

  return (
    <EmailLayout lang={locale} preview={t("preview", { tier: tierName })}>
      <Section>
        <EmailHeading>{t("heading")}</EmailHeading>
        <EmailText>{t("intro", { tier: tierName })}</EmailText>
        {DETAILS.map((detail) => (
          <Text className="m-0 mb-3 text-base text-neutral-900" key={detail}>
            <span className="block text-sm text-neutral-500">{t(`details.${detail}`)}</span>
            {values[detail]}
          </Text>
        ))}
        <EmailButton className="mt-3" href={polarUrl}>
          {t("open")}
        </EmailButton>
        <EmailText variant="footer">{t("recovery")}</EmailText>
      </Section>
    </EmailLayout>
  )
}
