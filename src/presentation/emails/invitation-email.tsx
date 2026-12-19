import type { JSX } from "react"

import { Section } from "react-email"
import { createTranslator } from "use-intl"

import type { Role } from "~/src/integrations/better-auth/auth.roles"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { INVITATION_LIFETIME_DAYS } from "~/src/modules/invitation/invitation.constants"

import type emailMessages from "~/messages/en-US/emails.invitation-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/email-heading"
import { EmailLayout } from "~/src/presentation/emails/email-layout"
import { EmailText } from "~/src/presentation/emails/email-text"

export const INVITATION_EMAIL_NAMESPACE = "emails.invitation-email"

interface InvitationEmailProps {
  readonly acceptUrl: string
  readonly inviter: string
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly role: Role
}

export const InvitationEmail = ({ acceptUrl, inviter, locale, messages, role }: Readonly<InvitationEmailProps>): JSX.Element => {
  const t = createTranslator({ locale, messages: { emails: { "invitation-email": messages } }, namespace: INVITATION_EMAIL_NAMESPACE })

  return (
    <EmailLayout lang={locale} preview={t("preview", { appName: APP_NAME, inviter })}>
      <EmailBrandHeader />
      <Section>
        <EmailHeading>{t("heading", { appName: APP_NAME })}</EmailHeading>
        <EmailText variant="lead">{t("body", { appName: APP_NAME, inviter, role: t(`roles.${role}`) })}</EmailText>
        <EmailButton href={acceptUrl}>{t("button")}</EmailButton>
        <EmailText variant="note">{t("expiry", { days: INVITATION_LIFETIME_DAYS })}</EmailText>
        <EmailFallbackLink url={acceptUrl}>{t("fallback")}</EmailFallbackLink>
        <EmailText variant="footer">{t("footer")}</EmailText>
      </Section>
    </EmailLayout>
  )
}
