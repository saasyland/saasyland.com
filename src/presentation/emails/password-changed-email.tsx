import type { JSX } from "react"

import { useTranslations } from "use-intl"

import type { User } from "~/src/modules/user/user.types"

import { APP_NAME } from "~/src/presentation/branding"
import { EmailBrandHeader } from "~/src/presentation/emails/_components/email-brand-header"
import { EmailButton } from "~/src/presentation/emails/_components/email-button"
import { EmailFallbackLink } from "~/src/presentation/emails/_components/email-fallback-link"
import { EmailHeading } from "~/src/presentation/emails/_components/email-heading"
import { EmailLayout } from "~/src/presentation/emails/_components/email-layout"
import { CONTACT_EMAIL_TAGS, emailLinkTag } from "~/src/presentation/emails/_components/email-link-tags"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

interface PasswordChangedEmailProps {
  readonly name: User["select"]["name"]
  readonly resetPasswordUrl: string
  readonly signInUrl: string
}

export const PasswordChangedEmail = ({ name, resetPasswordUrl, signInUrl }: PasswordChangedEmailProps): JSX.Element => {
  const t = useTranslations("emails.password-changed-email")

  return (
    <EmailLayout preview={t("preview", { appName: APP_NAME })}>
      <EmailBrandHeader />
      <EmailHeading>{t("heading")}</EmailHeading>
      <EmailText variant="lead">{t("body", { appName: APP_NAME, name })}</EmailText>
      <EmailButton href={signInUrl}>{t("button")}</EmailButton>
      <EmailFallbackLink url={signInUrl}>{t("fallback")}</EmailFallbackLink>
      <EmailText variant="note">{t.rich("warning", { ...CONTACT_EMAIL_TAGS, reset: emailLinkTag(resetPasswordUrl) })}</EmailText>
    </EmailLayout>
  )
}
