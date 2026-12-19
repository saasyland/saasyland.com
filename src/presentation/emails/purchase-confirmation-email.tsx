import type { JSX, ReactNode } from "react"

import { CodeInline, Heading, Hr, Section, Text } from "react-email"
import { createFormatter, createTranslator } from "use-intl"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { CurrencyCode } from "~/src/modules/_core/constants/currency"
import { EMAIL_DATE_TIME_FORMAT } from "~/src/modules/_core/constants/email"

import { CLI_SETUP_LINES } from "~/src/data/cli"
import { REFUND_TERMS } from "~/src/data/refunds"

import type emailMessages from "~/messages/en-US/emails.purchase-confirmation-email.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailLink } from "~/src/presentation/emails/email-link"
import { EmailText } from "~/src/presentation/emails/email-text"

export const PURCHASE_CONFIRMATION_EMAIL_NAMESPACE = "emails.purchase-confirmation-email"

const MAIL_TAGS = { mail: (chunks: ReactNode) => <EmailLink href={`mailto:${CONTACT_EMAIL}`}>{chunks}</EmailLink> }

export interface PurchaseConfirmationLinks {
  readonly account: string
  readonly docs: string
  readonly licence: string
  readonly refunds: string
  readonly terms: string
  readonly withdrawal: string
}

export interface PurchaseConfirmationStep {
  readonly link: string
  readonly text: string
  readonly url: string
}

interface PurchaseConfirmationEmailProps {
  readonly amount: number
  readonly currency: CurrencyCode
  readonly links: PurchaseConfirmationLinks
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly orderedAt: Date
  readonly reference: string
  readonly refundDeadline: Date
  readonly steps: readonly PurchaseConfirmationStep[]
  readonly tierName: string
  readonly withdrawalConsent: boolean
}

export const PurchaseConfirmationEmail = ({
  amount,
  currency,
  links,
  locale,
  messages,
  orderedAt,
  reference,
  refundDeadline,
  steps,
  tierName,
  withdrawalConsent,
}: Readonly<PurchaseConfirmationEmailProps>): JSX.Element => {
  const format = createFormatter({ formats: I18N.FORMATS, locale, timeZone: I18N.DEFAULT_TIMEZONE })
  const t = createTranslator({
    locale,
    messages: { emails: { "purchase-confirmation-email": messages } },
    namespace: PURCHASE_CONFIRMATION_EMAIL_NAMESPACE,
  })

  const date = format.dateTime(orderedAt, "calendarDate")
  const days = REFUND_TERMS.WITHDRAWAL_DAYS

  return (
    <EmailLayout lang={locale} preview={t("heading", { tier: tierName })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading", { tier: tierName })}</EmailHeading>
        <EmailText>{t("intro")}</EmailText>
        <EmailText>
          {t("details", { amount: format.number(amount, { currency, style: "currency" }), date, reference, tier: tierName })}
        </EmailText>
      </Section>
      <Section className="my-6 rounded-lg border border-solid border-neutral-200 px-5 py-4">
        <Heading as="h2" className="m-0 mb-3 text-lg font-bold text-neutral-900">
          {t("getStarted.title")}
        </Heading>
        <EmailText>{t("getStarted.key")}</EmailText>
        <EmailButton href={links.account}>{t("getStarted.button")}</EmailButton>
        <EmailFallbackLink url={links.account}>{t("getStarted.fallback")}</EmailFallbackLink>
        {CLI_SETUP_LINES.map(({ command, id }) => (
          <Text className="m-0 mt-4 text-base text-neutral-600" key={id}>
            {t(`getStarted.${id}`, { days })}
            <br />
            <CodeInline className="rounded-sm bg-neutral-100 px-1.5 py-0.5 font-mono text-sm text-neutral-900">{command}</CodeInline>
          </Text>
        ))}
        <Text className="m-0 mt-4 text-base text-neutral-600">
          {t.rich("getStarted.docs", { docs: (chunks) => <EmailLink href={links.docs}>{chunks}</EmailLink> })}
        </Text>
        {steps.map(({ link, text, url }) => (
          <Text className="m-0 mt-4 text-base text-neutral-600" key={url}>
            {text} <EmailLink href={url}>{link}</EmailLink>
          </Text>
        ))}
      </Section>
      <Section>
        {withdrawalConsent && <EmailText>{t("withdrawal.waived", { days })}</EmailText>}
        {!withdrawalConsent && (
          <EmailText>
            {t.rich("withdrawal.open", {
              ...MAIL_TAGS,
              days,
              email: CONTACT_EMAIL,
              withdrawal: (chunks) => <EmailLink href={links.withdrawal}>{chunks}</EmailLink>,
            })}
          </EmailText>
        )}
        <EmailText>
          {t.rich("refund", {
            ...MAIL_TAGS,
            deadline: format.dateTime(refundDeadline, EMAIL_DATE_TIME_FORMAT),
            email: CONTACT_EMAIL,
            withdrawal: (chunks) => <EmailLink href={links.withdrawal}>{chunks}</EmailLink>,
          })}
        </EmailText>
        <Hr className="my-6 border-neutral-200" />
        <Text className="m-0 text-sm text-neutral-500">
          {t.rich("terms", {
            date,
            licence: (chunks) => <EmailLink href={links.licence}>{chunks}</EmailLink>,
            refunds: (chunks) => <EmailLink href={links.refunds}>{chunks}</EmailLink>,
            terms: (chunks) => <EmailLink href={links.terms}>{chunks}</EmailLink>,
          })}
        </Text>
      </Section>
    </EmailLayout>
  )
}
