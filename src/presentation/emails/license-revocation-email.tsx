import type { JSX, ReactNode } from "react"

import { Button, Heading, Link, Section, Text } from "react-email"
import { createFormatter, createTranslator } from "use-intl"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { CurrencyCode } from "~/src/modules/_core/constants/currency"
import type { LICENSE_UPGRADE_REFUNDED, RevokedLicenseStatus } from "~/src/modules/license/license.constants"

import type emailMessages from "~/messages/en-US/emails.license-revocation-email.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailLayout } from "~/src/presentation/emails/email-layout"

export const LICENSE_REVOCATION_EMAIL_NAMESPACE = "emails.license-revocation-email"

const PARAGRAPH_CLASSNAME = "m-0 mb-4 text-base text-neutral-600"

const linkTo =
  (href: string) =>
  (chunks: ReactNode): JSX.Element => (
    <Link className="text-neutral-900 underline" href={href}>
      {chunks}
    </Link>
  )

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
        <Heading className="m-0 mb-4 text-2xl font-bold">{heading}</Heading>
        <Text className={PARAGRAPH_CLASSNAME}>
          {t(`${status}.details`, { amount, date: format.dateTime(orderedAt, "calendarDate"), reference })}
        </Text>
        <Text className="m-0 mb-6 text-base text-neutral-600">
          {t.rich(`${status}.effect`, { ...keptValues(notice), licence: linkTo(links.licence), refunds: linkTo(links.refunds) })}
        </Text>
        <Button
          className="box-border rounded-md bg-neutral-900 px-5 py-3 text-center text-base text-white no-underline"
          href={links.account}
        >
          {t("button")}
        </Button>
        <EmailFallbackLink label={t("fallback")} url={links.account} />
        <Text className="mt-6 mb-0 text-base text-neutral-600">
          {t.rich("contact", { email: CONTACT_EMAIL, mail: linkTo(`mailto:${CONTACT_EMAIL}`) })}
        </Text>
      </Section>
    </EmailLayout>
  )
}
