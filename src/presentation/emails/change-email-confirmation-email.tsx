import type { JSX } from "react"

import { useTranslations } from "use-intl"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import type { User } from "~/src/modules/user/user.types"

import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/_components/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/_components/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

interface ChangeEmailConfirmationEmailProps {
  readonly confirmUrl: string
  readonly name: User["select"]["name"]
  readonly newEmail: User["select"]["email"]
}

export const ChangeEmailConfirmationEmail = ({ confirmUrl, name, newEmail }: ChangeEmailConfirmationEmailProps): JSX.Element => {
  const t = useTranslations("emails.change-email-confirmation-email")

  return (
    <EmailLayout preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <EmailHeading>{t("heading")}</EmailHeading>
      <EmailText variant="lead">{t("body", { name, newEmail })}</EmailText>
      <EmailButton href={confirmUrl}>{t("button")}</EmailButton>
      <EmailText variant="note">{t("expiry", { hours: AUTH.EMAIL_LINK_LIFETIME_HOURS })}</EmailText>
      <EmailFallbackLink url={confirmUrl}>{t("fallback")}</EmailFallbackLink>
      <EmailText variant="footer">{t("footer")}</EmailText>
    </EmailLayout>
  )
}
