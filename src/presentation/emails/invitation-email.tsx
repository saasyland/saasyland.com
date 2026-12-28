import type { JSX } from "react"

import { useTranslations } from "use-intl"

import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import type { User } from "~/src/modules/user/user.types"

import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/_components/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/_components/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

interface InvitationEmailProps {
  readonly acceptUrl: string
  readonly inviter: User["select"]["name"]
  readonly role: Auth["role"]
}

export const InvitationEmail = ({ acceptUrl, inviter, role }: InvitationEmailProps): JSX.Element => {
  const t = useTranslations("emails.invitation-email")

  return (
    <EmailLayout preview={t("preview", { appName: APP_NAME, inviter })}>
      <EmailBrandHeader />
      <EmailHeading>{t("heading", { appName: APP_NAME })}</EmailHeading>
      <EmailText variant="lead">{t("body", { appName: APP_NAME, inviter, role: t(`roles.${role}`) })}</EmailText>
      <EmailButton href={acceptUrl}>{t("button")}</EmailButton>
      <EmailText variant="note">{t("expiry", { days: INVITATION.LIFETIME_DAYS })}</EmailText>
      <EmailFallbackLink url={acceptUrl}>{t("fallback")}</EmailFallbackLink>
      <EmailText variant="footer">{t("footer")}</EmailText>
    </EmailLayout>
  )
}
