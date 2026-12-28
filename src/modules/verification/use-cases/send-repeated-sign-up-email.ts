import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.server"
import type { User } from "~/src/modules/user/user.types"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import { verifyEmailLink } from "~/src/modules/verification/verification.server"

import { RepeatedSignUpEmail } from "~/src/presentation/emails/repeated-sign-up-email"

export const sendRepeatedSignUpEmail = async ({
  callbackURL,
  email,
  token,
}: {
  readonly callbackURL: string
  readonly email: User["select"]["email"]
  readonly token: string
}): Promise<void> => {
  if (await withinRecipientRateLimit({ kind: VERIFICATION.EMAIL_PURPOSE.VERIFY_EMAIL, recipient: email })) {
    const { locale, verifyUrl } = verifyEmailLink({ callbackURL, token })
    const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.REPEATED_SIGN_UP_EMAIL })

    await sendEmail({
      idempotency: { purpose: VERIFICATION.EMAIL_PURPOSE.REPEATED_SIGN_UP, token: crypto.randomUUID() },
      locale,
      namespace: NAMESPACES.EMAILS.REPEATED_SIGN_UP_EMAIL,
      react: createElement(RepeatedSignUpEmail, { verifyUrl }),
      subject: t("subject"),
      to: email,
    })
  }
}
