import type { JSX, ReactNode } from "react"

import { Heading, Section, Text } from "react-email"
import { createFormatter, createTranslator } from "use-intl"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { EMAIL_DATE_TIME_FORMAT } from "~/src/modules/_core/constants/email"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { REFUND_TERMS } from "~/src/data/refunds"

import type emailMessages from "~/messages/en-US/emails.withdrawal-acknowledgement-email.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailLink } from "~/src/presentation/emails/email-link"
import { EmailText } from "~/src/presentation/emails/email-text"

export const WITHDRAWAL_ACKNOWLEDGEMENT_EMAIL_NAMESPACE = "emails.withdrawal-acknowledgement-email"

const CONTENT = ["name", "reference", "email", "submittedAt"] as const

type Content = (typeof CONTENT)[number]

const MAIL_TAGS = {
  email: CONTACT_EMAIL,

  mail: (chunks: ReactNode): JSX.Element => <EmailLink href={`mailto:${CONTACT_EMAIL}`}>{chunks}</EmailLink>,
}

interface WithdrawalAcknowledgementEmailProps {
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly statement: Pick<Withdrawal["select"], "createdAt" | "email" | "name" | "reference">
}

export const WithdrawalAcknowledgementEmail = ({
  locale,
  messages,
  statement,
}: Readonly<WithdrawalAcknowledgementEmailProps>): JSX.Element => {
  const format = createFormatter({ formats: I18N.FORMATS, locale, timeZone: I18N.DEFAULT_TIMEZONE })
  const t = createTranslator({
    locale,
    messages: { emails: { "withdrawal-acknowledgement-email": messages } },
    namespace: WITHDRAWAL_ACKNOWLEDGEMENT_EMAIL_NAMESPACE,
  })

  const submittedAt = format.dateTime(statement.createdAt, EMAIL_DATE_TIME_FORMAT)
  const values: Record<Content, string> = {
    email: statement.email,
    name: statement.name,
    reference: statement.reference,
    submittedAt,
  }

  return (
    <EmailLayout lang={locale} preview={t("preview", { submittedAt })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading")}</EmailHeading>
        <EmailText>{t("intro")}</EmailText>
      </Section>
      <Section className="my-6 rounded-lg border border-solid border-neutral-200 px-5 py-4">
        <Heading as="h2" className="m-0 mb-3 text-lg font-bold text-neutral-900">
          {t("content.title")}
        </Heading>
        <Text className="m-0 mb-4 text-base text-neutral-900">{t("content.statement")}</Text>
        {CONTENT.map((detail) => (
          <Text className="m-0 mb-3 text-base text-neutral-900" key={detail}>
            <span className="block text-sm text-neutral-500">{t(`content.${detail}`)}</span>
            {values[detail]}
          </Text>
        ))}
      </Section>
      <Section>
        <EmailText>{t("next", { days: REFUND_TERMS.REIMBURSEMENT_DAYS })}</EmailText>
        <EmailText>{t.rich("questions", MAIL_TAGS)}</EmailText>
      </Section>
    </EmailLayout>
  )
}
