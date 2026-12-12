import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { createTranslator } from "use-intl"

import { polar } from "~/src/integrations/polar/polar.config"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { fromMinorUnits } from "~/src/modules/_core/constants/currency"
import {
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_EMAIL_PURPOSE,
  LICENSE_STATUS,
  LICENSE_UPGRADE_REFUNDED,
  type LicenseTier,
} from "~/src/modules/license/license.constants"
import type { UpgradeOrigin } from "~/src/modules/license/license.upgrades"
import { localizedTierName, orderCurrencySchema } from "~/src/modules/license/license.utils"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { revocationLinks } from "~/src/modules/license/use-cases/send-license-revocation-email"
import { orderLocale } from "~/src/modules/order/order.utils"

import type licenseRevocationMessages from "~/messages/en-US/emails.license-revocation-email.json"
import { LICENSE_REVOCATION_EMAIL_NAMESPACE, LicenseRevocationEmail } from "~/src/presentation/emails/license-revocation-email"

interface UpgradeRefund {
  readonly origin: UpgradeOrigin
  readonly polarOrderId: string
  readonly recipient: Readonly<{ email: string; id: string }>
  readonly tier: LicenseTier
}

export const sendUpgradeRefundEmail = async ({ origin, polarOrderId, recipient, tier }: UpgradeRefund): Promise<void> => {
  const current = await getLicense(recipient.id)

  if (current?.status !== LICENSE_STATUS.ACTIVE || current.polarOrderId !== origin.order || current.tier !== origin.tier) {
    return
  }

  const order = await polar.orders.get(polarOrderId)
  const locale = orderLocale(order.metadata)
  const currency = orderCurrencySchema.parse(order.currency)
  const [messages, tierName, keptTierName] = await Promise.all([
    loadNamespace<typeof licenseRevocationMessages>({ locale, namespace: LICENSE_REVOCATION_EMAIL_NAMESPACE }),
    localizedTierName(locale, tier),
    localizedTierName(locale, origin.tier),
  ])

  await sendEmail({
    idempotency: { purpose: LICENSE_EMAIL_PURPOSE.UPGRADE_REFUND_NOTICE, token: polarOrderId },
    react: createElement(LicenseRevocationEmail, {
      kept: { machines: LICENSE_ACTIVATION_LIMITS[origin.tier], tierName: keptTierName },
      links: revocationLinks(locale),
      locale,
      messages,
      orderedAt: new Date(order.created_at),
      reference: order.invoice_number ?? order.id,
      refunded: { amount: fromMinorUnits(order.refunded_amount + order.refunded_tax_amount, currency), currency },
      status: LICENSE_UPGRADE_REFUNDED,
      tierName,
    }),
    subject: createTranslator({ locale, messages })(`${LICENSE_UPGRADE_REFUNDED}.subject`, { tier: tierName }),
    to: recipient.email,
  })
}
