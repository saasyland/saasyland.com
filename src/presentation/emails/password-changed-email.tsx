import type { JSX, ReactNode } from "react"

import { Link, Section } from "react-email"
import { createTranslator } from "use-intl"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.password-changed-email.json"
import { APP_NAME, CONTACT_EMAIL } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailText } from "~/src/presentation/emails/email-text"

export const PASSWORD_CHANGED_EMAIL_NAMESPACE = "emails.password-changed-email"

const linkTo = (href: string): ((chunks: ReactNode) => JSX.Element) => {
  const link = (chunks: ReactNode): JSX.Element => (
    <Link className="text-neutral-900 underline" href={href}>
      {chunks}
    </Link>
  )

  return link
}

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
    namespace: "emails.password-changed-email",
  })

  return (
    <EmailLayout lang={locale} preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading")}</EmailHeading>
        <EmailText variant="lead">{t("body", { appName: APP_NAME, name })}</EmailText>
        <EmailButton href={signInUrl}>{t("button")}</EmailButton>
        <EmailFallbackLink label={t("fallback")} url={signInUrl} />
        <EmailText variant="note">
          {t.rich("warning", { email: CONTACT_EMAIL, mail: linkTo(`mailto:${CONTACT_EMAIL}`), reset: linkTo(resetPasswordUrl) })}
        </EmailText>
      </Section>
    </EmailLayout>
  )
}
