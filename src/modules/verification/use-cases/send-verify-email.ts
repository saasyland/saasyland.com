import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.server"
import type { User } from "~/src/modules/user/user.types"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import { verifyEmailLink } from "~/src/modules/verification/verification.server"

import { VerifyEmail } from "~/src/presentation/emails/verify-email"

export const sendVerifyEmail = async ({
  callbackURL,
  token,
  user,
}: {
  readonly callbackURL: string
  readonly token: string
  readonly user: Pick<User["select"], "email" | "name">
}): Promise<void> => {
  if (await withinRecipientRateLimit({ kind: VERIFICATION.EMAIL_PURPOSE.VERIFY_EMAIL, recipient: user.email })) {
    const { locale, verifyUrl } = verifyEmailLink({ callbackURL, token })
    const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.VERIFY_EMAIL })

    await sendEmail({
      idempotency: { purpose: VERIFICATION.EMAIL_PURPOSE.VERIFY_EMAIL, token: crypto.randomUUID() },
      locale,
      namespace: NAMESPACES.EMAILS.VERIFY_EMAIL,
      react: createElement(VerifyEmail, { name: user.name, verifyUrl }),
      subject: t("subject"),
      to: user.email,
    })
  }
}
