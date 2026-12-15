import "@tanstack/react-start/server-only"

import { createElement } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"
import { createTranslator } from "use-intl"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"
import { type RenderedEmail, renderEmail } from "~/src/integrations/resend/resend.utils"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { fromMinorUnits } from "~/src/modules/_core/constants/currency"
import { LICENSE_EMAIL_PURPOSE, LICENSE_STATUS, type LicenseTier, type RevokedLicenseStatus } from "~/src/modules/license/license.constants"
import { localizedTierName, orderCurrencySchema } from "~/src/modules/license/license.utils"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { sendOrderEmail } from "~/src/modules/license/use-cases/send-order-email"
import { orderLocale } from "~/src/modules/order/order.utils"

import type licenseRevocationMessages from "~/messages/en-US/emails.license-revocation-email.json"
import {
  LICENSE_REVOCATION_EMAIL_NAMESPACE,
  LicenseRevocationEmail,
  type LicenseRevocationLinks,
} from "~/src/presentation/emails/license-revocation-email"
import { ROUTES } from "~/src/routes"

const NOTICE_PURPOSES = {
  [LICENSE_STATUS.REFUNDED]: LICENSE_EMAIL_PURPOSE.REFUND_NOTICE,
  [LICENSE_STATUS.REVOKED]: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE,
} as const satisfies Record<RevokedLicenseStatus, string>

interface LicenseRevocation {
  readonly polarOrderId: string
  readonly recipient: Readonly<{ email: string; id: string }>
  readonly status: RevokedLicenseStatus
}

const absoluteUrl = (locale: SupportedLocale, pathname: string): string =>
  new URL(localizePathname({ locale, pathname }), getRequest().url).toString()

export const revocationLinks = (locale: SupportedLocale): LicenseRevocationLinks => ({
  account: absoluteUrl(locale, ROUTES.APP.LICENSE),
  licence: absoluteUrl(locale, ROUTES.LICENCE),
  refunds: absoluteUrl(locale, ROUTES.REFUNDS),
})

interface RevocationNotice {
  readonly order: models.Order
  readonly recipient: LicenseRevocation["recipient"]
  readonly status: RevokedLicenseStatus
  readonly tier: LicenseTier
}

const revocationEmail = async ({ order, recipient, status, tier }: RevocationNotice): Promise<RenderedEmail> => {
  const locale = orderLocale(order.metadata)
  const currency = orderCurrencySchema.parse(order.currency)
  const [messages, tierName] = await Promise.all([
    loadNamespace<typeof licenseRevocationMessages>({ locale, namespace: LICENSE_REVOCATION_EMAIL_NAMESPACE }),
    localizedTierName(locale, tier),
  ])

  return renderEmail({
    react: createElement(LicenseRevocationEmail, {
      links: revocationLinks(locale),
      locale,
      messages,
      orderedAt: new Date(order.created_at),
      reference: order.invoice_number ?? order.id,
      refunded: { amount: fromMinorUnits(order.refunded_amount + order.refunded_tax_amount, currency), currency },
      status,
      tierName,
    }),
    subject: createTranslator({ locale, messages })(`${status}.subject`, { tier: tierName }),
    to: recipient.email,
  })
}

export const sendLicenseRevocationEmail = async ({ polarOrderId, recipient, status }: LicenseRevocation): Promise<void> => {
  const current = await getLicense(recipient.id)

  if (current?.polarOrderId !== polarOrderId || current.status !== status) {
    return
  }

  const order = await polar.orders.get(polarOrderId)

  if (status === LICENSE_STATUS.REVOKED && order.status === POLAR_ORDER_STATUS.REFUNDED) {
    return
  }

  await sendOrderEmail({ polarOrderId, purpose: NOTICE_PURPOSES[status] }, () =>
    revocationEmail({ order, recipient, status, tier: current.tier }),
  )
}
