import type { JSX } from "react"

import { useLocale, useTranslations } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Currency } from "~/src/modules/_core/types/currency"
import type { License } from "~/src/modules/license/license.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { localizedUrl } from "~/src/lib/seo/seo"

import { EmailBrandHeader } from "~/src/presentation/emails/_components/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/_components/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { CONTACT_EMAIL_TAGS, emailLinkTag } from "~/src/presentation/emails/_components/email-link-tags"
import { EmailText } from "~/src/presentation/emails/_components/email-text"
import { ROUTES } from "~/src/routes"

interface LicenseRevocationEmailProps {
  readonly amount: number
  readonly baseUrl: string
  readonly currency: Currency["code"]
  readonly kept?: { readonly fromTier: string; readonly machines: number }
  readonly orderedAt: Date
  readonly reference: string
  readonly status: License["revokedStatus"] | License["upgradeNotice"]
  readonly tierName: string
}

export const LicenseRevocationEmail = ({
  amount,
  baseUrl,
  currency,
  kept,
  orderedAt,
  reference,
  status,
  tierName,
}: LicenseRevocationEmailProps): JSX.Element => {
  const t = useTranslations("emails.license-revocation-email")
  const format = useFormat()
  const locale = useLocale()

  const licenseUrl = localizedUrl({ baseUrl, locale, pathname: ROUTES.APP.LICENSE })

  return (
    <EmailLayout preview={t(`${status}.heading`, { tier: tierName })}>
      <EmailBrandHeader />
      <EmailHeading>{t(`${status}.heading`, { tier: tierName })}</EmailHeading>
      <EmailText>
        {t(`${status}.details`, {
          amount: format.currency({ amount, currency }),
          date: format.date({ format: I18N.FORMATS.dateTime.calendarDate, value: orderedAt }),
          reference,
        })}
      </EmailText>
      <EmailText variant="lead">
        {t.rich(`${status}.effect`, {
          ...kept,
          licence: emailLinkTag(localizedUrl({ baseUrl, locale, pathname: ROUTES.LICENCE })),
          refunds: emailLinkTag(localizedUrl({ baseUrl, locale, pathname: ROUTES.REFUNDS })),
        })}
      </EmailText>
      <EmailButton href={licenseUrl}>{t("button")}</EmailButton>
      <EmailFallbackLink url={licenseUrl}>{t("fallback")}</EmailFallbackLink>
      <EmailText variant="note">{t.rich("contact", CONTACT_EMAIL_TAGS)}</EmailText>
    </EmailLayout>
  )
}
