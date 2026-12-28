import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { getRequest } from "@tanstack/react-start/server"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { LICENSE } from "~/src/modules/license/license.constants"
import { localizedTierName } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { orderLocale } from "~/src/modules/order/order.server"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

import { LicenseRevocationEmail } from "~/src/presentation/emails/license-revocation-email"

export const sendLicenseRevocationEmail = async ({
  polarOrderId,
  recipient,
  status,
}: {
  readonly polarOrderId: Order["select"]["id"]
  readonly recipient: Readonly<Pick<User["select"], "email" | "id">>
  readonly status: License["revokedStatus"]
}): Promise<void> => {
  const current = await getLicense(recipient.id)

  if (current?.polarOrderId !== polarOrderId || current.status !== status) {
    return
  }

  const order = await polar.orders.get(polarOrderId)

  if (status === LICENSE.STATUS.REVOKED && order.status === POLAR.ORDER_STATUS.REFUNDED) {
    return
  }

  const locale = orderLocale(order.metadata)
  const currency = fieldsZodSchemas.currencyCode.parse(order.currency)
  const [t, tierName] = await Promise.all([
    loadTranslator({ locale, namespace: NAMESPACES.EMAILS.LICENSE_REVOCATION_EMAIL }),
    localizedTierName({ locale, tier: current.tier }),
  ])

  await sendEmail({
    idempotency: { purpose: LICENSE.REVOCATION_NOTICE_PURPOSES[status], token: polarOrderId },
    locale,
    namespace: NAMESPACES.EMAILS.LICENSE_REVOCATION_EMAIL,
    react: createElement(LicenseRevocationEmail, {
      amount: fromMinorUnits({ currency, minorUnits: order.refunded_amount + order.refunded_tax_amount }),
      baseUrl: getRequest().url,
      currency,
      orderedAt: new Date(order.created_at),
      reference: order.invoice_number ?? order.id,
      status,
      tierName,
    }),
    subject: t(`${status}.subject`, { tier: tierName }),
    to: recipient.email,
  })
}
