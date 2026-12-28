import type { JSX } from "react"

import { Heading, Section, Text } from "react-email"
import { useTranslations } from "use-intl"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { EmailBrandHeader } from "~/src/presentation/emails/_components/email-brand-header"
import { EmailDetail } from "~/src/presentation/emails/_components/email-detail"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { CONTACT_EMAIL_TAGS } from "~/src/presentation/emails/_components/email-link-tags"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const WithdrawalAcknowledgementEmail = ({
  statement,
}: {
  readonly statement: Pick<Withdrawal["select"], "createdAt" | "email" | "name" | "reference">
}): JSX.Element => {
  const t = useTranslations("emails.withdrawal-acknowledgement-email")
  const format = useFormat()

  const submittedAt = format.date({ value: statement.createdAt })

  return (
    <EmailLayout preview={t("preview", { submittedAt })}>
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
        <EmailDetail label={t("content.name")}>{statement.name}</EmailDetail>
        <EmailDetail label={t("content.reference")}>{statement.reference}</EmailDetail>
        <EmailDetail label={t("content.email")}>{statement.email}</EmailDetail>
        <EmailDetail label={t("content.submittedAt")}>{submittedAt}</EmailDetail>
      </Section>
      <Section>
        <EmailText>{t("next", { days: REFUND_TERMS.REIMBURSEMENT_DAYS })}</EmailText>
        <EmailText>{t.rich("questions", CONTACT_EMAIL_TAGS)}</EmailText>
      </Section>
    </EmailLayout>
  )
}
