import type { JSX } from "react"

import { Section } from "react-email"
import { createTranslator } from "use-intl"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.change-email-confirmation-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailText } from "~/src/presentation/emails/email-text"

export const CHANGE_EMAIL_CONFIRMATION_NAMESPACE = "emails.change-email-confirmation-email"

interface ChangeEmailConfirmationEmailProps {
  readonly confirmUrl: string
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly name: string
  readonly newEmail: string
}

export const ChangeEmailConfirmationEmail = ({
  messages,
  confirmUrl,
  locale,
  name,
  newEmail,
}: Readonly<ChangeEmailConfirmationEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "change-email-confirmation-email": messages } },
    namespace: CHANGE_EMAIL_CONFIRMATION_NAMESPACE,
  })

  return (
    <EmailLayout lang={locale} preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading")}</EmailHeading>
        <EmailText variant="lead">{t("body", { name, newEmail })}</EmailText>
        <EmailButton href={confirmUrl}>{t("button")}</EmailButton>
        <EmailText variant="note">{t("expiry", { hours: EMAIL_LINK_LIFETIME_HOURS })}</EmailText>
        <EmailFallbackLink url={confirmUrl}>{t("fallback")}</EmailFallbackLink>
        <EmailText variant="footer">{t("footer")}</EmailText>
      </Section>
    </EmailLayout>
  )
}
