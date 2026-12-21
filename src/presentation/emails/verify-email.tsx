import type { JSX } from "react"

import { createTranslator } from "use-intl"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.verify-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailActionLayout } from "~/src/presentation/emails/_components/email-action-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const VERIFY_EMAIL_NAMESPACE = "emails.verify-email"

interface VerifyEmailProps {
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly name: string
  readonly verifyUrl: string
}

export const VerifyEmail = ({ messages, locale, name, verifyUrl }: Readonly<VerifyEmailProps>): JSX.Element => {
  const t = createTranslator({ locale, messages: { emails: { "verify-email": messages } }, namespace: VERIFY_EMAIL_NAMESPACE })

  return (
    <EmailActionLayout
      action={t("button")}
      expiry={t("expiry", { hours: EMAIL_LINK_LIFETIME_HOURS })}
      fallback={t("fallback")}
      footer={t("footer")}
      heading={t("heading")}
      lang={locale}
      preview={t("preview", { appName: APP_NAME })}
      url={verifyUrl}
    >
      <EmailText variant="lead">{t("body", { name })}</EmailText>
    </EmailActionLayout>
  )
}
