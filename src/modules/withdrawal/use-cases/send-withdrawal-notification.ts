import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { TIME } from "~/src/modules/_core/constants/time"
import { localizedTierName } from "~/src/modules/license/license.server"
import { polarOrderUrl } from "~/src/modules/order/order.server"
import type { User } from "~/src/modules/user/user.types"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { CONTACT_EMAIL, NOTIFICATIONS_EMAIL } from "~/src/presentation/branding"
import { WithdrawalNotificationEmail } from "~/src/presentation/emails/withdrawal-notification-email"
import { ROUTES } from "~/src/routes"

const adminUserUrl = ({ origin, userId }: { readonly origin: string; readonly userId: User["select"]["id"] }): string =>
  new URL(localizePathname({ locale: I18N.DEFAULT_LOCALE, pathname: `${ROUTES.ADMIN.USERS.INDEX}/${userId}` }), origin).toString()

export const sendWithdrawalNotification = async ({ contract, origin, statement }: Withdrawal["notification"]): Promise<void> => {
  const locale = I18N.DEFAULT_LOCALE
  const t = await loadTranslator({ locale, namespace: NAMESPACES.EMAILS.WITHDRAWAL_NOTIFICATION_EMAIL })
  const tierName = contract && (await localizedTierName({ locale, tier: contract.tier }))

  const deadline = new Date(statement.createdAt.getTime() + REFUND_TERMS.REIMBURSEMENT_DAYS * TIME.MILLISECONDS_PER_DAY)

  await sendEmail({
    from: NOTIFICATIONS_EMAIL,
    idempotency: { purpose: WITHDRAWAL.EMAIL_PURPOSE.WITHDRAWAL_NOTIFICATION, token: statement.id },
    locale,
    namespace: NAMESPACES.EMAILS.WITHDRAWAL_NOTIFICATION_EMAIL,
    react: createElement(WithdrawalNotificationEmail, {
      deadline,
      statement,
      ...(tierName && { tierName }),
      ...(statement.userId && { accountUrl: adminUserUrl({ origin, userId: statement.userId }) }),
      ...(statement.polarOrderId && { polarUrl: polarOrderUrl(statement.polarOrderId) }),
    }),
    replyTo: statement.email,
    subject: t("subject", { name: statement.name }),
    to: CONTACT_EMAIL,
  })
}
