import type { JSX } from "react"

import { Text } from "react-email"
import { useTranslations } from "use-intl"

import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"

export const NewsletterNotificationEmail = ({
  subscriber,
}: {
  readonly subscriber: Pick<NewsletterSubscriber["select"], "email" | "locale">
}): JSX.Element => {
  const t = useTranslations("emails.newsletter-notification-email")

  return (
    <EmailLayout preview={t("preview")}>
      <EmailHeading>{t("heading")}</EmailHeading>
      <Text className="m-0 text-base text-neutral-600">{t("body", { email: subscriber.email, locale: subscriber.locale })}</Text>
    </EmailLayout>
  )
}
