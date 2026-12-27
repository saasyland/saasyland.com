import "@tanstack/react-start/server-only"

import { createElement } from "react"

import { getRequest } from "@tanstack/react-start/server"
import { createTranslator } from "use-intl"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"
import { sendEmail } from "~/src/integrations/resend/resend.utils"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { currencyCodeField } from "~/src/modules/_core/utils/zod-fields"
import { LICENSE_STATUS, REVOCATION_NOTICE_PURPOSES, type RevokedLicenseStatus } from "~/src/modules/license/license.constants"
import { localizedTierName } from "~/src/modules/license/license.utils"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import type { Order } from "~/src/modules/order/order.types"
import { orderLocale } from "~/src/modules/order/order.utils"
import type { User } from "~/src/modules/user/user.types"

import { localizedUrl } from "~/src/lib/seo/seo"

import type licenseRevocationMessages from "~/messages/en-US/emails.license-revocation-email.json"
import {
  LICENSE_REVOCATION_EMAIL_NAMESPACE,
  LicenseRevocationEmail,
  type LicenseRevocationLinks,
} from "~/src/presentation/emails/license-revocation-email"
import { ROUTES } from "~/src/routes"

interface LicenseRevocation {
  readonly polarOrderId: Order["select"]["id"]
  readonly recipient: Readonly<Pick<User["select"], "email" | "id">>
  readonly status: RevokedLicenseStatus
}

export const revocationLinks = (locale: SupportedLocale): LicenseRevocationLinks => ({
  account: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.APP.LICENSE }),
  licence: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.LICENCE }),
  refunds: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.REFUNDS }),
})

export const sendLicenseRevocationEmail = async ({ polarOrderId, recipient, status }: LicenseRevocation): Promise<void> => {
  const current = await getLicense(recipient.id)

  if (current?.polarOrderId !== polarOrderId || current.status !== status) {
    return
  }

  const order = await polar.orders.get(polarOrderId)

  if (status === LICENSE_STATUS.REVOKED && order.status === POLAR_ORDER_STATUS.REFUNDED) {
    return
  }

  const locale = orderLocale(order.metadata)
  const currency = currencyCodeField.parse(order.currency)
  const [messages, tierName] = await Promise.all([
    loadNamespace<typeof licenseRevocationMessages>({ locale, namespace: LICENSE_REVOCATION_EMAIL_NAMESPACE }),
    localizedTierName({ locale, tier: current.tier }),
  ])

  await sendEmail({
    idempotency: { purpose: REVOCATION_NOTICE_PURPOSES[status], token: polarOrderId },
    react: createElement(LicenseRevocationEmail, {
      links: revocationLinks(locale),
      locale,
      messages,
      orderedAt: new Date(order.created_at),
      reference: order.invoice_number ?? order.id,
      refunded: { amount: fromMinorUnits({ currency, minorUnits: order.refunded_amount + order.refunded_tax_amount }), currency },
      status,
      tierName,
    }),
    subject: createTranslator({ locale, messages })(`${status}.subject`, { tier: tierName }),
    to: recipient.email,
  })
}
