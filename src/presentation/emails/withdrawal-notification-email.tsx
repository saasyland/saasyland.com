import type { JSX } from "react"

import { Section, Text } from "react-email"
import { createFormatter, createTranslator } from "use-intl"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { EMAIL_DATE_TIME_FORMAT } from "~/src/modules/_core/constants/email"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { REFUND_TERMS } from "~/src/data/refunds"

import type emailMessages from "~/messages/en-US/emails.withdrawal-notification-email.json"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const WITHDRAWAL_NOTIFICATION_EMAIL_NAMESPACE = "emails.withdrawal-notification-email"

const DETAILS = ["submittedAt", "name", "email", "reference", "channel", "licence", "eligibility", "acknowledgement"] as const

type Detail = (typeof DETAILS)[number]

interface WithdrawalNotificationEmailProps {
  readonly accountUrl?: string
  readonly deadline: Date
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly polarUrl?: string
  readonly statement: Pick<
    Withdrawal["select"],
    "acknowledgedAt" | "channel" | "createdAt" | "eligibility" | "email" | "name" | "reference"
  >
  readonly tierName: string | undefined
}

export const WithdrawalNotificationEmail = ({
  accountUrl = "",
  deadline,
  locale,
  messages,
  polarUrl = "",
  statement,
  tierName = "",
}: Readonly<WithdrawalNotificationEmailProps>): JSX.Element => {
  const format = createFormatter({ formats: I18N.FORMATS, locale, timeZone: I18N.DEFAULT_TIMEZONE })
  const t = createTranslator({
    locale,
    messages: { emails: { "withdrawal-notification-email": messages } },
    namespace: WITHDRAWAL_NOTIFICATION_EMAIL_NAMESPACE,
  })

  const acknowledgement = (sentAt: Date | null): string => {
    if (!sentAt) {
      return t("acknowledgement.notSent")
    }

    return t("acknowledgement.sent", { sentAt: format.dateTime(sentAt, EMAIL_DATE_TIME_FORMAT) })
  }

  const submittedAt = format.dateTime(statement.createdAt, EMAIL_DATE_TIME_FORMAT)
  const { name } = statement
  const values: Record<Detail, string> = {
    acknowledgement: acknowledgement(statement.acknowledgedAt),
    channel: t(`channel.${statement.channel}`),
    eligibility: t(`eligibility.${statement.eligibility}`, { days: REFUND_TERMS.WITHDRAWAL_DAYS }),
    email: statement.email,
    licence: tierName.length > 0 ? t("licence.matched", { tier: tierName }) : t("licence.unmatched"),
    name,
    reference: statement.reference,
    submittedAt,
  }

  return (
    <EmailLayout lang={locale} preview={t("preview", { name, submittedAt })}>
      <Section>
        <EmailHeading>{t("heading")}</EmailHeading>
        <EmailText>{t("intro", { name, submittedAt })}</EmailText>
        {DETAILS.map((detail) => (
          <Text className="m-0 mb-3 text-base text-neutral-900" key={detail}>
            <span className="block text-sm text-neutral-500">{t(`details.${detail}`)}</span>
            {values[detail]}
          </Text>
        ))}
        <Text className="mt-6 text-base text-neutral-600">
          {t("next", { deadline: format.dateTime(deadline, EMAIL_DATE_TIME_FORMAT) })}
        </Text>
        {accountUrl.length > 0 && (
          <EmailButton className="mt-3 mr-3" href={accountUrl}>
            {t("openAccount")}
          </EmailButton>
        )}
        {polarUrl.length > 0 && (
          <EmailButton className="mt-3 mr-3" href={polarUrl}>
            {t("openOrder")}
          </EmailButton>
        )}
      </Section>
    </EmailLayout>
  )
}
