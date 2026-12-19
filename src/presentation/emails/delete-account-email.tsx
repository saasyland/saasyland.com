import type { JSX } from "react"

import { Section, Text } from "react-email"
import { createTranslator } from "use-intl"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.delete-account-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailText } from "~/src/presentation/emails/email-text"

export const DELETE_ACCOUNT_EMAIL_NAMESPACE = "emails.delete-account-email"

interface DeleteAccountEmailProps {
  readonly confirmUrl: string
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly name: string
}

export const DeleteAccountEmail = ({ confirmUrl, locale, messages, name }: Readonly<DeleteAccountEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "delete-account-email": messages } },
    namespace: "emails.delete-account-email",
  })

  return (
    <EmailLayout lang={locale} preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading")}</EmailHeading>
        <Text className="m-0 mb-4 text-base text-neutral-600">{t("body", { appName: APP_NAME, name })}</Text>
        <EmailText variant="lead">{t("consequences")}</EmailText>
        <EmailButton href={confirmUrl}>{t("button")}</EmailButton>
        <EmailText variant="note">{t("expiry", { hours: EMAIL_LINK_LIFETIME_HOURS })}</EmailText>
        <EmailFallbackLink label={t("fallback")} url={confirmUrl} />
        <EmailText variant="footer">{t("footer")}</EmailText>
      </Section>
    </EmailLayout>
  )
}
