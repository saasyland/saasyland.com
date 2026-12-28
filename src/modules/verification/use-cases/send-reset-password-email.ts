import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { localeOfCallbackURL } from "~/src/integrations/use-intl/i18n.paths"

import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.server"
import type { User } from "~/src/modules/user/user.types"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

import { ResetPasswordEmail } from "~/src/presentation/emails/reset-password-email"

export const sendResetPasswordEmail = async ({
  token,
  url,
  user,
}: {
  readonly token: string
  readonly url: string
  readonly user: Pick<User["select"], "email" | "name">
}): Promise<void> => {
  if (await withinRecipientRateLimit({ kind: VERIFICATION.EMAIL_PURPOSE.RESET_PASSWORD, recipient: user.email })) {
    const locale = localeOfCallbackURL(url)
    const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.RESET_PASSWORD_EMAIL })

    await sendEmail({
      idempotency: { purpose: VERIFICATION.EMAIL_PURPOSE.RESET_PASSWORD, token },
      locale,
      namespace: NAMESPACES.EMAILS.RESET_PASSWORD_EMAIL,
      react: createElement(ResetPasswordEmail, { name: user.name, resetPasswordUrl: url }),
      subject: t("subject"),
      to: user.email,
    })
  }
}
