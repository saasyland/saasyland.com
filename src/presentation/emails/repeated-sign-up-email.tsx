import type { JSX } from "react"

import { useTranslations } from "use-intl"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/_components/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/_components/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

interface RepeatedSignUpEmailProps {
  readonly verifyUrl: string
}

export const RepeatedSignUpEmail = ({ verifyUrl }: RepeatedSignUpEmailProps): JSX.Element => {
  const t = useTranslations("emails.repeated-sign-up-email")

  return (
    <EmailLayout preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <EmailHeading>{t("heading")}</EmailHeading>
      <EmailText variant="lead">{t("body", { appName: APP_NAME })}</EmailText>
      <EmailButton href={verifyUrl}>{t("button")}</EmailButton>
      <EmailText variant="note">{t("expiry", { hours: AUTH.EMAIL_LINK_LIFETIME_HOURS })}</EmailText>
      <EmailFallbackLink url={verifyUrl}>{t("fallback")}</EmailFallbackLink>
      <EmailText variant="footer">{t("footer")}</EmailText>
    </EmailLayout>
  )
}
