import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { localeOfCallbackURL } from "~/src/integrations/use-intl/i18n.paths"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { User } from "~/src/modules/user/user.types"

import { ChangeEmailConfirmationEmail } from "~/src/presentation/emails/change-email-confirmation-email"

export const sendChangeEmailConfirmationEmail = async ({
  newEmail,
  token,
  url,
  user,
}: {
  readonly newEmail: User["select"]["email"]
  readonly token: string
  readonly url: string
  readonly user: Pick<User["select"], "email" | "name">
}): Promise<void> => {
  const locale = localeOfCallbackURL(url)
  const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.CHANGE_EMAIL_CONFIRMATION_EMAIL })

  await sendEmail({
    idempotency: { purpose: ACCOUNT.EMAIL_PURPOSE.CHANGE_EMAIL_CONFIRMATION, token },
    locale,
    namespace: NAMESPACES.EMAILS.CHANGE_EMAIL_CONFIRMATION_EMAIL,
    react: createElement(ChangeEmailConfirmationEmail, { confirmUrl: url, name: user.name, newEmail }),
    subject: t("subject"),
    to: user.email,
  })
}
