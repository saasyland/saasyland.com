import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { createTranslator } from "use-intl"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"
import { VERIFICATION_EMAIL_PURPOSE } from "~/src/modules/verification/verification.constants"
import { verifyEmailLink } from "~/src/modules/verification/verification.links"

import type repeatedSignUpMessages from "~/messages/en-US/emails.repeated-sign-up-email.json"
import { REPEATED_SIGN_UP_EMAIL_NAMESPACE, RepeatedSignUpEmail } from "~/src/presentation/emails/repeated-sign-up-email"

export const sendRepeatedSignUpEmail = async ({
  callbackURL,
  email,
  token,
}: {
  readonly callbackURL: string
  readonly email: string
  readonly token: string
}): Promise<void> => {
  if (!(await withinRecipientRateLimit({ kind: VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL, recipient: email }))) {
    console.warn("[email] verification email not sent: the recipient reached the hourly limit")

    return
  }

  const { locale, verifyUrl } = verifyEmailLink({ callbackURL, token })
  const messages = await loadNamespace<typeof repeatedSignUpMessages>({ locale, namespace: REPEATED_SIGN_UP_EMAIL_NAMESPACE })

  await sendEmail({
    idempotency: { purpose: VERIFICATION_EMAIL_PURPOSE.REPEATED_SIGN_UP, token: crypto.randomUUID() },
    react: createElement(RepeatedSignUpEmail, { locale, messages, verifyUrl }),
    subject: createTranslator({ locale, messages })("subject"),
    to: email,
  })
}
