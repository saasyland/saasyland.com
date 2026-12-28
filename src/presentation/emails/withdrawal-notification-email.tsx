import type { JSX } from "react"

import { Text } from "react-email"
import { useTranslations } from "use-intl"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailDetail } from "~/src/presentation/emails/_components/email-detail"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

interface WithdrawalNotificationEmailProps {
  readonly accountUrl?: string
  readonly deadline: Date
  readonly polarUrl?: string
  readonly statement: Pick<
    Withdrawal["select"],
    "acknowledgedAt" | "channel" | "createdAt" | "eligibility" | "email" | "name" | "reference"
  >
  readonly tierName?: string
}

export const WithdrawalNotificationEmail = ({
  accountUrl,
  deadline,
  polarUrl,
  statement: { acknowledgedAt, channel, createdAt, eligibility, email, name, reference },
  tierName,
}: WithdrawalNotificationEmailProps): JSX.Element => {
  const t = useTranslations("emails.withdrawal-notification-email")
  const format = useFormat()

  const submittedAt = format.date({ value: createdAt })

  return (
    <EmailLayout preview={t("preview", { name, submittedAt })}>
      <EmailHeading>{t("heading")}</EmailHeading>
      <EmailText>{t("intro", { name, submittedAt })}</EmailText>
      <EmailDetail label={t("details.submittedAt")}>{submittedAt}</EmailDetail>
      <EmailDetail label={t("details.name")}>{name}</EmailDetail>
      <EmailDetail label={t("details.email")}>{email}</EmailDetail>
      <EmailDetail label={t("details.reference")}>{reference}</EmailDetail>
      <EmailDetail label={t("details.channel")}>{t(`channel.${channel}`)}</EmailDetail>
      <EmailDetail label={t("details.licence")}>{tierName ? t("licence.matched", { tier: tierName }) : t("licence.unmatched")}</EmailDetail>
      <EmailDetail label={t("details.eligibility")}>{t(`eligibility.${eligibility}`, { days: REFUND_TERMS.WITHDRAWAL_DAYS })}</EmailDetail>
      <EmailDetail label={t("details.acknowledgement")}>
        {acknowledgedAt ? t("acknowledgement.sent", { sentAt: format.date({ value: acknowledgedAt }) }) : t("acknowledgement.notSent")}
      </EmailDetail>
      <Text className="mt-6 text-base text-neutral-600">{t("next", { deadline: format.date({ value: deadline }) })}</Text>
      {accountUrl && (
        <EmailButton className="mt-3 mr-3" href={accountUrl}>
          {t("openAccount")}
        </EmailButton>
      )}
      {polarUrl && (
        <EmailButton className="mt-3 mr-3" href={polarUrl}>
          {t("openOrder")}
        </EmailButton>
      )}
    </EmailLayout>
  )
}
