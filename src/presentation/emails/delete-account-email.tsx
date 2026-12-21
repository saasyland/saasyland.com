import type { JSX } from "react"

import { createTranslator } from "use-intl"

import { EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type emailMessages from "~/messages/en-US/emails.delete-account-email.json"
import { APP_NAME } from "~/src/presentation/branding"
import { EmailActionLayout } from "~/src/presentation/emails/_components/email-action-layout"
import { EmailText } from "~/src/presentation/emails/_components/email-text"

export const DELETE_ACCOUNT_EMAIL_NAMESPACE = "emails.delete-account-email"

interface DeleteAccountEmailProps {
  readonly confirmUrl: string
  readonly locale: SupportedLocale
  readonly messages: typeof emailMessages
  readonly name: string
}

export const DeleteAccountEmail = ({ confirmUrl, locale, messages, name }: Readonly<DeleteAccountEmailProps>): JSX.Element => {
  const t = createTranslator({
    locale,
    messages: { emails: { "delete-account-email": messages } },
    namespace: DELETE_ACCOUNT_EMAIL_NAMESPACE,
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
      <EmailText>{t("body", { appName: APP_NAME, name })}</EmailText>
      <EmailText variant="lead">{t("consequences")}</EmailText>
    </EmailActionLayout>
  )
}
