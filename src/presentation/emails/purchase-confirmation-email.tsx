import type { JSX } from "react"

import { CodeInline, Heading, Hr, Section, Text } from "react-email"
import { useLocale, useTranslations } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import type { Currency } from "~/src/modules/_core/types/currency"

import { useFormat } from "~/src/hooks/intl/use-format"

import { localizedUrl } from "~/src/lib/seo/seo"

import { EmailBrandHeader } from "~/src/presentation/emails/_components/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/_components/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { EmailLink } from "~/src/presentation/emails/_components/email-link"
import { CONTACT_EMAIL_TAGS, emailLinkTag } from "~/src/presentation/emails/_components/email-link-tags"
import { EmailText } from "~/src/presentation/emails/_components/email-text"
import { ROUTES } from "~/src/routes"

interface PurchaseConfirmationEmailProps {
  readonly amount: number
  readonly baseUrl: string
  readonly currency: Currency["code"]
  readonly orderedAt: Date
  readonly reference: string
  readonly refundDeadline: Date
  readonly steps: readonly { readonly link: string; readonly text: string; readonly url: string }[]
  readonly tierName: string
  readonly withdrawalConsent: boolean
}

export const PurchaseConfirmationEmail = ({
  amount,
  baseUrl,
  currency,
  orderedAt,
  reference,
  refundDeadline,
  steps,
  tierName,
  withdrawalConsent,
}: PurchaseConfirmationEmailProps): JSX.Element => {
  const t = useTranslations("emails.purchase-confirmation-email")
  const format = useFormat()
  const locale = useLocale()

  const date = format.date({ format: I18N.FORMATS.dateTime.calendarDate, value: orderedAt })
  const days = REFUND_TERMS.WITHDRAWAL_DAYS
  const licenseUrl = localizedUrl({ baseUrl, locale, pathname: ROUTES.APP.LICENSE })
  const withdrawalTags = {
    ...CONTACT_EMAIL_TAGS,
    withdrawal: emailLinkTag(localizedUrl({ baseUrl, locale, pathname: ROUTES.WITHDRAWAL })),
  }

  return (
    <EmailLayout preview={t("heading", { tier: tierName })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading", { tier: tierName })}</EmailHeading>
        <EmailText>{t("intro")}</EmailText>
        <EmailText>{t("details", { amount: format.currency({ amount, currency }), date, reference, tier: tierName })}</EmailText>
      </Section>
      <Section className="my-6 rounded-lg border border-solid border-neutral-200 px-5 py-4">
        <Heading as="h2" className="m-0 mb-3 text-lg font-bold text-neutral-900">
          {t("getStarted.title")}
        </Heading>
        <EmailText>{t("getStarted.key")}</EmailText>
        <EmailButton href={licenseUrl}>{t("getStarted.button")}</EmailButton>
        <EmailFallbackLink url={licenseUrl}>{t("getStarted.fallback")}</EmailFallbackLink>
        {CLI.SETUP_LINES.map(({ command, id }) => (
          <Text className="m-0 mt-4 text-base text-neutral-600" key={id}>
            {t(`getStarted.${id}`, { days })}
            <br />
            <CodeInline className="rounded-sm bg-neutral-100 px-1.5 py-0.5 font-mono text-sm text-neutral-900">{command}</CodeInline>
          </Text>
        ))}
        <Text className="m-0 mt-4 text-base text-neutral-600">
          {t.rich("getStarted.docs", { docs: emailLinkTag(localizedUrl({ baseUrl, locale, pathname: ROUTES.DOCS.CLI })) })}
        </Text>
        {steps.map(({ link, text, url }) => (
          <Text className="m-0 mt-4 text-base text-neutral-600" key={url}>
            {text} <EmailLink href={url}>{link}</EmailLink>
          </Text>
        ))}
      </Section>
      <Section>
        <EmailText>
          {withdrawalConsent ? t("withdrawal.waived", { days }) : t.rich("withdrawal.open", { ...withdrawalTags, days })}
        </EmailText>
        <EmailText>
          {t.rich("refund", {
            ...withdrawalTags,
            deadline: format.date({ value: refundDeadline }),
          })}
        </EmailText>
        <Hr className="my-6 border-neutral-200" />
        <Text className="m-0 text-sm text-neutral-500">
          {t.rich("terms", {
            date,
            licence: emailLinkTag(localizedUrl({ baseUrl, locale, pathname: ROUTES.LICENCE })),
            refunds: emailLinkTag(localizedUrl({ baseUrl, locale, pathname: ROUTES.REFUNDS })),
            terms: emailLinkTag(localizedUrl({ baseUrl, locale, pathname: ROUTES.TERMS })),
          })}
        </Text>
      </Section>
    </EmailLayout>
  )
}
