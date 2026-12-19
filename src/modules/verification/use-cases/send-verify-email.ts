import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { createTranslator } from "use-intl"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"
import type { User } from "~/src/modules/user/user.types"
import { VERIFICATION_EMAIL_PURPOSE } from "~/src/modules/verification/verification.constants"
import { verifyEmailLink } from "~/src/modules/verification/verification.links"

import type verifyEmailMessages from "~/messages/en-US/emails.verify-email.json"
import { VERIFY_EMAIL_NAMESPACE, VerifyEmail } from "~/src/presentation/emails/verify-email"

export const sendVerifyEmail = async ({
  callbackURL,
  token,
  user,
}: {
  readonly callbackURL: string
  readonly token: string
  readonly user: Pick<User["select"], "email" | "name">
}): Promise<void> => {
  if (!(await withinRecipientRateLimit({ kind: VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL, recipient: user.email }))) {
    console.warn("[email] verification email not sent: the recipient reached the hourly limit")

    return
  }

  const { locale, verifyUrl } = verifyEmailLink({ callbackURL, token })
  const messages = await loadNamespace<typeof verifyEmailMessages>({ locale, namespace: VERIFY_EMAIL_NAMESPACE })

  await sendEmail({
    idempotency: { purpose: VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL, token: crypto.randomUUID() },
    react: createElement(VerifyEmail, { locale, messages, name: user.name, verifyUrl }),
    subject: createTranslator({ locale, messages })("subject"),
    to: user.email,
  })
}
