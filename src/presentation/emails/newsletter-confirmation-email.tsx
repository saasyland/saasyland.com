import type { JSX } from "react"

import { Link, Text } from "react-email"
import { createTranslator } from "use-intl"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CONFIRMATION_WINDOW_IN_HOURS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { NEWSLETTER_SENDING } from "~/src/data/newsletter"

import type emailMessages from "~/messages/en-US/emails.newsletter-confirmation-email.json"
import { APP_DOMAIN, CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const NEWSLETTER_CONFIRMATION_NAMESPACE = "emails.newsletter-confirmation-email"

interface NewsletterConfirmationEmailProps {
  readonly confirmUrl: string
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
}

export const NewsletterConfirmationEmail = ({ messages, confirmUrl, locale }: Readonly<NewsletterConfirmationEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "newsletter-confirmation-email": messages } },
    namespace: NEWSLETTER_CONFIRMATION_NAMESPACE,
  })

  return (
    <EmailLayout lang={locale} preview={t("preview")}>
      <EmailHeading>{t("heading")}</EmailHeading>
      <EmailText variant="lead">{t("body", { appDomain: APP_DOMAIN, sending: NEWSLETTER_SENDING })}</EmailText>
      <EmailButton href={confirmUrl}>{t("button")}</EmailButton>
      <EmailText variant="footer">{t("footer", { hours: CONFIRMATION_WINDOW_IN_HOURS })}</EmailText>
      <Text className="m-0 text-sm text-neutral-500">
        <Link className="text-neutral-500 underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </Link>
      </Text>
    </EmailLayout>
  )
}
