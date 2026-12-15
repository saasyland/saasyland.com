import "@tanstack/react-start/server-only"

import { createElement } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { createTranslator } from "use-intl"

import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"
import { type RenderedEmail, renderEmail } from "~/src/integrations/resend/resend.utils"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { fromMinorUnits } from "~/src/modules/_core/constants/currency"
import {
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_EMAIL_PURPOSE,
  LICENSE_STATUS,
  LICENSE_UPGRADE_NOTICE,
  type RevokedLicenseStatus,
} from "~/src/modules/license/license.constants"
import { type LicenseUpgrade, localizedTierName, orderCurrencySchema } from "~/src/modules/license/license.utils"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { revocationLinks } from "~/src/modules/license/use-cases/send-license-revocation-email"
import { sendOrderEmail } from "~/src/modules/license/use-cases/send-order-email"
import { orderLocale } from "~/src/modules/order/order.utils"

import type licenseRevocationMessages from "~/messages/en-US/emails.license-revocation-email.json"
import { LICENSE_REVOCATION_EMAIL_NAMESPACE, LicenseRevocationEmail } from "~/src/presentation/emails/license-revocation-email"

const UPGRADE_NOTICE_PURPOSES = {
  [LICENSE_STATUS.REFUNDED]: LICENSE_EMAIL_PURPOSE.UPGRADE_REFUND_NOTICE,
  [LICENSE_STATUS.REVOKED]: LICENSE_EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE,
} as const satisfies Record<RevokedLicenseStatus, string>

type EndedUpgradeOrder = Pick<
  models.Order,
  "created_at" | "currency" | "id" | "invoice_number" | "metadata" | "refunded_amount" | "refunded_tax_amount" | "status"
>

interface UpgradeRevocation {
  readonly order: EndedUpgradeOrder
  readonly recipient: Readonly<{ email: string; id: string }>
  readonly status: RevokedLicenseStatus
  readonly upgrade: LicenseUpgrade
}

const upgradeRevocationEmail = async ({
  order,
  recipient,
  status,
  upgrade: { origin, tier },
}: UpgradeRevocation): Promise<RenderedEmail> => {
  const notice = LICENSE_UPGRADE_NOTICE[status]
  const locale = orderLocale(order.metadata)
  const currency = orderCurrencySchema.parse(order.currency)
  const [messages, tierName, keptTierName] = await Promise.all([
    loadNamespace<typeof licenseRevocationMessages>({ locale, namespace: LICENSE_REVOCATION_EMAIL_NAMESPACE }),
    localizedTierName(locale, tier),
    localizedTierName(locale, origin.tier),
  ])

  return renderEmail({
    react: createElement(LicenseRevocationEmail, {
      kept: { machines: LICENSE_ACTIVATION_LIMITS[origin.tier], tierName: keptTierName },
      links: revocationLinks(locale),
      locale,
      messages,
      orderedAt: new Date(order.created_at),
      reference: order.invoice_number ?? order.id,
      refunded: { amount: fromMinorUnits(order.refunded_amount + order.refunded_tax_amount, currency), currency },
      status: notice,
      tierName,
    }),
    subject: createTranslator({ locale, messages })(`${notice}.subject`, { tier: tierName }),
    to: recipient.email,
  })
}

export const sendUpgradeRevocationEmail = async (revocation: UpgradeRevocation): Promise<void> => {
  const { order, recipient, status, upgrade } = revocation
  const current = await getLicense(recipient.id)
  const toldByRefund = status === LICENSE_STATUS.REVOKED && order.status === POLAR_ORDER_STATUS.REFUNDED
  const isBackOnOrigin =
    current?.status === LICENSE_STATUS.ACTIVE && current.polarOrderId === upgrade.origin.order && current.tier === upgrade.origin.tier

  if (!isBackOnOrigin || toldByRefund) {
    return
  }

  await sendOrderEmail({ polarOrderId: order.id, purpose: UPGRADE_NOTICE_PURPOSES[status] }, () => upgradeRevocationEmail(revocation))
}
