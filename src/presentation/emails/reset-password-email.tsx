import type { JSX } from "react"

import { createTranslator } from "use-intl"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.reset-password-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailActionLayout } from "~/src/presentation/emails/_components/email-action-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const RESET_PASSWORD_NAMESPACE = "emails.reset-password-email"

interface ResetPasswordEmailProps {
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly name: string
  readonly resetPasswordUrl: string
}

export const ResetPasswordEmail = ({ messages, locale, name, resetPasswordUrl }: Readonly<ResetPasswordEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "reset-password-email": messages } },
    namespace: RESET_PASSWORD_NAMESPACE,
  })

  return (
    <EmailActionLayout
      action={t("button")}
      expiry={t("expiry", { hours: EMAIL_LINK_LIFETIME_HOURS })}
      fallback={t("fallback")}
      footer={t("footer")}
      heading={t("heading")}
      lang={locale}
      preview={t("preview", { appName: APP_NAME })}
      url={resetPasswordUrl}
    >
      <EmailText variant="lead">{t("body", { name })}</EmailText>
    </EmailActionLayout>
  )
}
