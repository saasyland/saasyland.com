import type { JSX } from "react"

import { Section } from "react-email"
import { createTranslator } from "use-intl"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.reset-password-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailFooter, EmailLead, EmailNote } from "~/src/presentation/emails/email-paragraph"

export const RESET_PASSWORD_NAMESPACE = "emails.reset-password-email"

interface ResetPasswordEmailProps {
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly name: string
  readonly resetPasswordUrl: string
}

export const ResetPasswordEmail = ({ messages, locale, name, resetPasswordUrl }: Readonly<ResetPasswordEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "reset-password-email": messages } },
    namespace: "emails.reset-password-email",
  })

  return (
    <EmailLayout lang={locale} preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading")}</EmailHeading>
        <EmailLead>{t("body", { name })}</EmailLead>
        <EmailButton href={resetPasswordUrl}>{t("button")}</EmailButton>
        <EmailNote>{t("expiry", { hours: EMAIL_LINK_LIFETIME_HOURS })}</EmailNote>
        <EmailFallbackLink label={t("fallback")} url={resetPasswordUrl} />
        <EmailFooter>{t("footer")}</EmailFooter>
      </Section>
    </EmailLayout>
  )
}
