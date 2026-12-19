import type { JSX } from "react"

import { Section } from "react-email"
import { createFormatter, createTranslator } from "use-intl"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { CurrencyCode } from "~/src/modules/_core/constants/currency"
import type { LicenseUpgradeNotice, RevokedLicenseStatus } from "~/src/modules/license/license.constants"

import type emailMessages from "~/messages/en-US/emails.license-revocation-email.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailLink } from "~/src/presentation/emails/email-link"
import { EmailText } from "~/src/presentation/emails/email-text"

export const LICENSE_REVOCATION_EMAIL_NAMESPACE = "emails.license-revocation-email"

export interface LicenseRevocationLinks {
  readonly account: string
  readonly licence: string
  readonly refunds: string
}

export interface KeptLicense {
  readonly machines: number
  readonly tierName: string
}

type LicenseNotice = { readonly status: RevokedLicenseStatus } | { readonly kept: KeptLicense; readonly status: LicenseUpgradeNotice }

type LicenseRevocationEmailProps = LicenseNotice & {
  readonly links: LicenseRevocationLinks
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly orderedAt: Date
  readonly reference: string
  readonly refunded: Readonly<{ amount: number; currency: CurrencyCode }>
  readonly tierName: string
}

export const LicenseRevocationEmail = ({
  links,
  locale,
  messages,
  orderedAt,
  reference,
  refunded,
  tierName,
  ...notice
}: Readonly<LicenseRevocationEmailProps>): JSX.Element => {
  const { status } = notice
  const format = createFormatter({ formats: I18N.FORMATS, locale, timeZone: I18N.DEFAULT_TIMEZONE })
  const t = createTranslator({
    locale,
    messages: { emails: { "license-revocation-email": messages } },
    namespace: LICENSE_REVOCATION_EMAIL_NAMESPACE,
  })

  const heading = t(`${status}.heading`, { tier: tierName })
  const amount = format.number(refunded.amount, { currency: refunded.currency, style: "currency" })

  return (
    <EmailLayout lang={locale} preview={heading}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{heading}</EmailHeading>
        <EmailText>{t(`${status}.details`, { amount, date: format.dateTime(orderedAt, "calendarDate"), reference })}</EmailText>
        <EmailText variant="lead">
          {t.rich(`${status}.effect`, {
            ...("kept" in notice && { fromTier: notice.kept.tierName, machines: notice.kept.machines }),
            licence: (chunks) => <EmailLink href={links.licence}>{chunks}</EmailLink>,
            refunds: (chunks) => <EmailLink href={links.refunds}>{chunks}</EmailLink>,
          })}
        </EmailText>
        <EmailButton href={links.account}>{t("button")}</EmailButton>
        <EmailFallbackLink url={links.account}>{t("fallback")}</EmailFallbackLink>
        <EmailText variant="note">
          {t.rich("contact", { email: CONTACT_EMAIL, mail: (chunks) => <EmailLink href={`mailto:${CONTACT_EMAIL}`}>{chunks}</EmailLink> })}
        </EmailText>
      </Section>
    </EmailLayout>
  )
}
