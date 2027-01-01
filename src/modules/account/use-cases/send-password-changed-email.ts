import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { pageCallbackURL } from "~/src/integrations/better-auth/auth.callback-url"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import { accountEmailLinks } from "~/src/modules/account/account.server"
import type { User } from "~/src/modules/user/user.types"

import { APP_NAME } from "~/src/presentation/branding"
import { PasswordChangedEmail } from "~/src/presentation/emails/password-changed-email"

export const sendPasswordChangedEmail = async ({
  callbackURL = pageCallbackURL(),
  user,
}: {
  readonly callbackURL?: string
  readonly user: Pick<User["select"], "email" | "name">
}): Promise<void> => {
  const { locale, resetPasswordUrl, signInUrl } = accountEmailLinks(callbackURL)
  const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.PASSWORD_CHANGED_EMAIL })

  await sendEmail({
    idempotency: { purpose: ACCOUNT.EMAIL_PURPOSE.PASSWORD_CHANGED, token: crypto.randomUUID() },
    locale,
    namespace: NAMESPACES.EMAILS.PASSWORD_CHANGED_EMAIL,
    react: createElement(PasswordChangedEmail, { name: user.name, resetPasswordUrl, signInUrl }),
    subject: t("subject", { appName: APP_NAME }),
    to: user.email,
  })
}
