import type { JSX, ReactNode } from "react"

import { Link, Section } from "react-email"
import { createFormatter, createTranslator } from "use-intl"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { CurrencyCode } from "~/src/modules/_core/constants/currency"
import type { LICENSE_UPGRADE_REFUNDED, RevokedLicenseStatus } from "~/src/modules/license/license.constants"

import type emailMessages from "~/messages/en-US/emails.license-revocation-email.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailLead, EmailNote, EmailParagraph } from "~/src/presentation/emails/email-paragraph"

export const LICENSE_REVOCATION_EMAIL_NAMESPACE = "emails.license-revocation-email"

const linkTo = (href: string): ((chunks: ReactNode) => JSX.Element) => {
  const link = (chunks: ReactNode): JSX.Element => (
    <Link className="text-neutral-900 underline" href={href}>
      {chunks}
    </Link>
  )

  return link
}

export interface LicenseRevocationLinks {
  readonly account: string
  readonly licence: string
  readonly refunds: string
}

export interface KeptLicense {
  readonly machines: number
  readonly tierName: string
}

type LicenseNotice =
  | { readonly status: RevokedLicenseStatus }
  | { readonly kept: KeptLicense; readonly status: typeof LICENSE_UPGRADE_REFUNDED }

type LicenseRevocationEmailProps = LicenseNotice & {
  readonly links: LicenseRevocationLinks
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly orderedAt: Date
  readonly reference: string
  readonly refunded: Readonly<{ amount: number; currency: CurrencyCode }>
  readonly tierName: string
}

const keptValues = (notice: LicenseNotice): Readonly<Record<string, number | string>> =>
  "kept" in notice ? { fromTier: notice.kept.tierName, machines: notice.kept.machines } : {}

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
    namespace: "emails.license-revocation-email",
  })

  const heading = t(`${status}.heading`, { tier: tierName })
  const amount = format.number(refunded.amount, { currency: refunded.currency, style: "currency" })

  return (
    <EmailLayout lang={locale} preview={heading}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{heading}</EmailHeading>
        <EmailParagraph>{t(`${status}.details`, { amount, date: format.dateTime(orderedAt, "calendarDate"), reference })}</EmailParagraph>
        <EmailLead>
          {t.rich(`${status}.effect`, { ...keptValues(notice), licence: linkTo(links.licence), refunds: linkTo(links.refunds) })}
        </EmailLead>
        <EmailButton href={links.account}>{t("button")}</EmailButton>
        <EmailFallbackLink label={t("fallback")} url={links.account} />
        <EmailNote>{t.rich("contact", { email: CONTACT_EMAIL, mail: linkTo(`mailto:${CONTACT_EMAIL}`) })}</EmailNote>
      </Section>
    </EmailLayout>
  )
}
