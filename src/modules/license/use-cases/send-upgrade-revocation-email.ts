import "@tanstack/react-start/server-only"

import { createElement } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"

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
import type { User } from "~/src/modules/user/user.types"

import { LicenseRevocationEmail } from "~/src/presentation/emails/license-revocation-email"

export const sendUpgradeRevocationEmail = async ({
  order,
  recipient,
  status,
  upgrade: { origin, tier },
}: {
  readonly order: Pick<
    models.Order,
    "created_at" | "currency" | "id" | "invoice_number" | "metadata" | "refunded_amount" | "refunded_tax_amount" | "status"
  >
  readonly recipient: Readonly<Pick<User["select"], "email" | "id">>
  readonly status: License["revokedStatus"]
  readonly upgrade: License["upgrade"]
}): Promise<void> => {
  const current = await getLicense(recipient.id)
  const toldByRefund = status === LICENSE.STATUS.REVOKED && order.status === POLAR.ORDER_STATUS.REFUNDED

  if (current?.status !== LICENSE.STATUS.ACTIVE || current.polarOrderId !== origin.order || current.tier !== origin.tier || toldByRefund) {
    return
  }

  const notice = LICENSE.UPGRADE_NOTICE[status]
  const locale = orderLocale(order.metadata)
  const currency = fieldsZodSchemas.currencyCode.parse(order.currency)
  const [t, tierName, fromTier] = await Promise.all([
    loadTranslator({ locale, namespace: NAMESPACES.EMAILS.LICENSE_REVOCATION_EMAIL }),
    localizedTierName({ locale, tier }),
    localizedTierName({ locale, tier: origin.tier }),
  ])

  await sendEmail({
    idempotency: { purpose: LICENSE.UPGRADE_NOTICE_PURPOSES[status], token: order.id },
    locale,
    namespace: NAMESPACES.EMAILS.LICENSE_REVOCATION_EMAIL,
    react: createElement(LicenseRevocationEmail, {
      amount: fromMinorUnits({ currency, minorUnits: order.refunded_amount + order.refunded_tax_amount }),
      baseUrl: getRequest().url,
      currency,
      kept: { fromTier, machines: LICENSE.ACTIVATION_LIMITS[origin.tier] },
      orderedAt: new Date(order.created_at),
      reference: order.invoice_number ?? order.id,
      status: notice,
      tierName,
    }),
    subject: t(`${notice}.subject`, { tier: tierName }),
    to: recipient.email,
  })
}
