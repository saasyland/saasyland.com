import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { WithdrawalAcknowledgementEmail } from "~/src/presentation/emails/withdrawal-acknowledgement-email"

export const sendWithdrawalAcknowledgement = async (statement: Withdrawal["select"]): Promise<void> => {
  const { locale } = statement
  const t = await loadTranslator({
    locale,
    namespace: NAMESPACES.EMAILS.WITHDRAWAL_ACKNOWLEDGEMENT_EMAIL,
  })

  await sendEmail({
    idempotency: { purpose: WITHDRAWAL.EMAIL_PURPOSE.WITHDRAWAL_ACKNOWLEDGEMENT, token: statement.id },
    locale,
    namespace: NAMESPACES.EMAILS.WITHDRAWAL_ACKNOWLEDGEMENT_EMAIL,
    react: createElement(WithdrawalAcknowledgementEmail, { statement }),
    subject: t("subject"),
    to: statement.email,
  })
}
