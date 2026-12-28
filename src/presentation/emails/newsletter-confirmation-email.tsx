import type { JSX } from "react"

import { Link, Text } from "react-email"
import { useTranslations } from "use-intl"

import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { APP_DOMAIN, CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const NewsletterConfirmationEmail = ({ confirmUrl }: { readonly confirmUrl: string }): JSX.Element => {
  const t = useTranslations("emails.newsletter-confirmation-email")

  return (
    <EmailLayout preview={t("preview")}>
      <EmailHeading>{t("heading")}</EmailHeading>
      <EmailText variant="lead">{t("body", { appDomain: APP_DOMAIN, sending: NEWSLETTER_ISSUE.SENDING })}</EmailText>
      <EmailButton href={confirmUrl}>{t("button")}</EmailButton>
      <EmailText variant="footer">{t("footer", { hours: NEWSLETTER_SUBSCRIBER.CONFIRMATION_WINDOW_IN_HOURS })}</EmailText>
      <Text className="m-0 text-sm text-neutral-500">
        <Link className="text-neutral-500 underline" href={`mailto:${CONTACT_EMAIL}`}>
          {CONTACT_EMAIL}
        </Link>
      </Text>
    </EmailLayout>
  )
}
