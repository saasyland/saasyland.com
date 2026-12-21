import type { JSX } from "react"

import { Section, Text } from "react-email"
import { createTranslator } from "use-intl"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.newsletter-notification-email.json"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"

export const NEWSLETTER_NOTIFICATION_NAMESPACE = "emails.newsletter-notification-email"

interface NewsletterNotificationEmailProps {
  readonly email: string
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly subscriberLocale: SupportedLocale
}

export const NewsletterNotificationEmail = ({
  email,
  locale,
  messages,
  subscriberLocale,
}: Readonly<NewsletterNotificationEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "newsletter-notification-email": messages } },
    namespace: NEWSLETTER_NOTIFICATION_NAMESPACE,
  })

  return (
    <EmailLayout lang={locale} preview={t("preview")}>
      <Section>
        <EmailHeading>{t("heading")}</EmailHeading>
        <Text className="m-0 text-base text-neutral-600">{t("body", { email, locale: subscriberLocale })}</Text>
      </Section>
    </EmailLayout>
  )
}
