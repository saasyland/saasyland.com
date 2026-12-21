import type { JSX } from "react"

import { createTranslator } from "use-intl"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.repeated-sign-up-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailActionLayout } from "~/src/presentation/emails/_components/email-action-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const REPEATED_SIGN_UP_EMAIL_NAMESPACE = "emails.repeated-sign-up-email"

interface RepeatedSignUpEmailProps {
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly verifyUrl: string
}

export const RepeatedSignUpEmail = ({ locale, messages, verifyUrl }: Readonly<RepeatedSignUpEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "repeated-sign-up-email": messages } },
    namespace: REPEATED_SIGN_UP_EMAIL_NAMESPACE,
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
      url={verifyUrl}
    >
      <EmailText variant="lead">{t("body", { appName: APP_NAME })}</EmailText>
    </EmailActionLayout>
  )
}
