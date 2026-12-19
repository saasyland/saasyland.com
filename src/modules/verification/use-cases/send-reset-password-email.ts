import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { createTranslator } from "use-intl"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { localeOfCallbackURL } from "~/src/integrations/use-intl/i18n.paths"

import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"
import type { User } from "~/src/modules/user/user.types"
import { VERIFICATION_EMAIL_PURPOSE } from "~/src/modules/verification/verification.constants"

import type resetPasswordMessages from "~/messages/en-US/emails.reset-password-email.json"
import { RESET_PASSWORD_NAMESPACE, ResetPasswordEmail } from "~/src/presentation/emails/reset-password-email"

export const sendResetPasswordEmail = async ({
  token,
  url,
  user,
}: {
  readonly token: string
  readonly url: string
  readonly user: Pick<User["select"], "email" | "name">
}): Promise<void> => {
  if (!(await withinRecipientRateLimit({ kind: VERIFICATION_EMAIL_PURPOSE.RESET_PASSWORD, recipient: user.email }))) {
    console.warn("[email] password reset email not sent: the recipient reached the hourly limit")

    return
  }

  const locale = localeOfCallbackURL(url)
  const messages = await loadNamespace<typeof resetPasswordMessages>({ locale, namespace: RESET_PASSWORD_NAMESPACE })

  await sendEmail({
    idempotency: { purpose: VERIFICATION_EMAIL_PURPOSE.RESET_PASSWORD, token },
    react: createElement(ResetPasswordEmail, { locale, messages, name: user.name, resetPasswordUrl: url }),
    subject: createTranslator({ locale, messages })("subject"),
    to: user.email,
  })
}
