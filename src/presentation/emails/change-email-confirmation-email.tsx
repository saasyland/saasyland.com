import type { JSX } from "react"

import { createTranslator } from "use-intl"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.change-email-confirmation-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailActionLayout } from "~/src/presentation/emails/_components/email-action-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const CHANGE_EMAIL_CONFIRMATION_NAMESPACE = "emails.change-email-confirmation-email"

interface ChangeEmailConfirmationEmailProps {
  readonly confirmUrl: string
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly name: string
  readonly newEmail: string
}

export const ChangeEmailConfirmationEmail = ({
  messages,
  confirmUrl,
  locale,
  name,
  newEmail,
}: Readonly<ChangeEmailConfirmationEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "change-email-confirmation-email": messages } },
    namespace: CHANGE_EMAIL_CONFIRMATION_NAMESPACE,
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
      url={confirmUrl}
    >
      <EmailText variant="lead">{t("body", { name, newEmail })}</EmailText>
    </EmailActionLayout>
  )
}
