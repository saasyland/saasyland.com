import type { JSX } from "react"

import { Section } from "react-email"
import { createTranslator } from "use-intl"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.password-changed-email.json"
import { APP_NAME, CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailLink } from "~/src/presentation/emails/email-link"
import { EmailText } from "~/src/presentation/emails/email-text"

export const PASSWORD_CHANGED_EMAIL_NAMESPACE = "emails.password-changed-email"

interface PasswordChangedEmailProps {
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly name: string
  readonly resetPasswordUrl: string
  readonly signInUrl: string
}

export const PasswordChangedEmail = ({
  locale,
  messages,
  name,
  resetPasswordUrl,
  signInUrl,
}: Readonly<PasswordChangedEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "password-changed-email": messages } },
    namespace: PASSWORD_CHANGED_EMAIL_NAMESPACE,
  })

  return (
    <EmailLayout lang={locale} preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading")}</EmailHeading>
        <EmailText variant="lead">{t("body", { appName: APP_NAME, name })}</EmailText>
        <EmailButton href={signInUrl}>{t("button")}</EmailButton>
        <EmailFallbackLink url={signInUrl}>{t("fallback")}</EmailFallbackLink>
        <EmailText variant="note">
          {t.rich("warning", {
            email: CONTACT_EMAIL,
            mail: (chunks) => <EmailLink href={`mailto:${CONTACT_EMAIL}`}>{chunks}</EmailLink>,
            reset: (chunks) => <EmailLink href={resetPasswordUrl}>{chunks}</EmailLink>,
          })}
        </EmailText>
      </Section>
    </EmailLayout>
  )
}
