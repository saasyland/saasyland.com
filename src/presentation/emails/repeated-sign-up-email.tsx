import type { JSX } from "react"

import { Section } from "react-email"
import { createTranslator } from "use-intl"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.repeated-sign-up-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailText } from "~/src/presentation/emails/email-text"

export const REPEATED_SIGN_UP_EMAIL_NAMESPACE = "emails.repeated-sign-up-email"

interface RepeatedSignUpEmailProps {
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly verifyUrl: string
}

export const RepeatedSignUpEmail = ({ locale, messages, verifyUrl }: Readonly<RepeatedSignUpEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "repeated-sign-up-email": messages } },
    namespace: REPEATED_SIGN_UP_EMAIL_NAMESPACE,
  })

  return (
    <EmailLayout lang={locale} preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading")}</EmailHeading>
        <EmailText variant="lead">{t("body", { appName: APP_NAME })}</EmailText>
        <EmailButton href={verifyUrl}>{t("button")}</EmailButton>
        <EmailText variant="note">{t("expiry", { hours: EMAIL_LINK_LIFETIME_HOURS })}</EmailText>
        <EmailFallbackLink url={verifyUrl}>{t("fallback")}</EmailFallbackLink>
        <EmailText variant="footer">{t("footer")}</EmailText>
      </Section>
    </EmailLayout>
  )
}
