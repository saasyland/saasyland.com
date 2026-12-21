import type { JSX } from "react"

import { createTranslator } from "use-intl"

import type { Role } from "~/src/integrations/better-auth/auth.access"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { INVITATION_LIFETIME_DAYS } from "~/src/modules/invitation/invitation.constants"

import type emailMessages from "~/messages/en-US/emails.invitation-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailActionLayout } from "~/src/presentation/emails/_components/email-action-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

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
    <EmailActionLayout
      action={t("button")}
      expiry={t("expiry", { days: INVITATION_LIFETIME_DAYS })}
      fallback={t("fallback")}
      footer={t("footer")}
      heading={t("heading", { appName: APP_NAME })}
      lang={locale}
      preview={t("preview", { appName: APP_NAME, inviter })}
      url={acceptUrl}
    >
      <EmailText variant="lead">{t("body", { appName: APP_NAME, inviter, role: t(`roles.${role}`) })}</EmailText>
    </EmailActionLayout>
  )
}
