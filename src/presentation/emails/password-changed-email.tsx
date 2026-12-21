import type { JSX } from "react"

import { Section } from "react-email"
import { createTranslator } from "use-intl"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.password-changed-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/_components/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/_components/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { CONTACT_EMAIL_TAGS, emailLinkTag } from "~/src/presentation/emails/_components/email-link-tags"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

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
            ...CONTACT_EMAIL_TAGS,
            reset: emailLinkTag(resetPasswordUrl),
          })}
        </EmailText>
      </Section>
    </EmailLayout>
  )
}
