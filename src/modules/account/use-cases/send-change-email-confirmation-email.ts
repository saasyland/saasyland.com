import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { createTranslator } from "use-intl"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { localeOfCallbackURL } from "~/src/integrations/use-intl/i18n.paths"

import { ACCOUNT_EMAIL_PURPOSE } from "~/src/modules/account/account.constants"
import type { User } from "~/src/modules/user/user.types"

import type changeEmailMessages from "~/messages/en-US/emails.change-email-confirmation-email.json"
import {
  CHANGE_EMAIL_CONFIRMATION_NAMESPACE,
  ChangeEmailConfirmationEmail,
} from "~/src/presentation/emails/change-email-confirmation-email"

export const sendChangeEmailConfirmationEmail = async ({
  newEmail,
  token,
  url,
  user,
}: {
  readonly newEmail: string
  readonly token: string
  readonly url: string
  readonly user: Pick<User["select"], "email" | "name">
}): Promise<void> => {
  const locale = localeOfCallbackURL(url)
  const messages = await loadNamespace<typeof changeEmailMessages>({ locale, namespace: CHANGE_EMAIL_CONFIRMATION_NAMESPACE })

  await sendEmail({
    idempotency: { purpose: ACCOUNT_EMAIL_PURPOSE.CHANGE_EMAIL_CONFIRMATION, token },
    react: createElement(ChangeEmailConfirmationEmail, { confirmUrl: url, locale, messages, name: user.name, newEmail }),
    subject: createTranslator({ locale, messages })("subject"),
    to: user.email,
  })
}
