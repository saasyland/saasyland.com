import "@tanstack/react-start/server-only"

import { createElement } from "react"

import type { models } from "@polar-sh/sdk/2026-10"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { LICENSE } from "~/src/modules/license/license.constants"
import { localizedTierName } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { polarOrderUrl } from "~/src/modules/order/order.server"

import { CONTACT_EMAIL, NOTIFICATIONS_EMAIL } from "~/src/presentation/branding"
import { UnmatchedOrderAlertEmail } from "~/src/presentation/emails/unmatched-order-alert-email"

export const sendUnmatchedOrderAlert = async ({
  order,
  tier,
}: {
  readonly order: Pick<models.Order, "created_at" | "currency" | "id" | "total_amount"> & {
    readonly customer: Pick<models.OrderCustomer, "email" | "name">
  }
  readonly tier: License["select"]["tier"]
}): Promise<void> => {
  const locale = I18N.DEFAULT_LOCALE
  const currency = fieldsZodSchemas.currencyCode.parse(order.currency)
  const [t, tierName] = await Promise.all([
    loadTranslator({ locale, namespace: NAMESPACES.EMAILS.UNMATCHED_ORDER_ALERT_EMAIL }),
    localizedTierName({ locale, tier }),
  ])

  await sendEmail({
    from: NOTIFICATIONS_EMAIL,
    idempotency: { purpose: LICENSE.EMAIL_PURPOSE.UNMATCHED_ORDER_ALERT, token: order.id },
    locale,
    namespace: NAMESPACES.EMAILS.UNMATCHED_ORDER_ALERT_EMAIL,
    react: createElement(UnmatchedOrderAlertEmail, {
      amount: fromMinorUnits({ currency, minorUnits: order.total_amount }),
      currency,
      customer: order.customer,
      orderId: order.id,
      orderedAt: new Date(order.created_at),
      polarUrl: polarOrderUrl(order.id),
      tierName,
    }),
    ...(order.customer.email && { replyTo: order.customer.email }),
    subject: t("subject", { tier: tierName }),
    to: CONTACT_EMAIL,
  })
}
