import "@tanstack/react-start/server-only"

import { createElement } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { PRICING } from "~/src/modules/_core/constants/pricing"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { LICENSE } from "~/src/modules/license/license.constants"
import { refundDeadline } from "~/src/modules/license/license.refunds"
import { localizedTierName } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { holdsCourseLicense } from "~/src/modules/license/use-cases/holds-course-license"
import { orderLocale } from "~/src/modules/order/order.server"
import type { User } from "~/src/modules/user/user.types"

import { mailtoUrl } from "~/src/lib/browser/mailto"
import { localizedUrl } from "~/src/lib/seo/seo"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { PurchaseConfirmationEmail } from "~/src/presentation/emails/purchase-confirmation-email"
import { ROUTES } from "~/src/routes"

const nextSteps = async ({ locale, userId }: { readonly locale: I18n["locale"]; readonly userId: User["select"]["id"] }) => {
  if (await holdsCourseLicense(userId)) {
    const t = await loadTranslator({ locale, namespace: NAMESPACES.PURCHASE_EMAIL.COURSES })

    return [{ link: t("link"), text: t("text"), url: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.COURSES.INDEX }) }]
  }

  return []
}

const supportSteps = async ({
  locale,
  tier,
  tierName,
}: {
  readonly locale: I18n["locale"]
  readonly tier: License["select"]["tier"]
  readonly tierName: string
}) => {
  const perks = PRICING.TIER_SUPPORT_PERKS[tier]

  if (perks.length === 0) {
    return []
  }

  const t = await loadTranslator({ locale, namespace: NAMESPACES.PAGES.LICENSE })
  const values = {
    days: PRICING.TIER_SUPPORT.RESPONSE_BUSINESS_DAYS,
    email: CONTACT_EMAIL,
    minutes: PRICING.TIER_SUPPORT.CALL_MINUTES,
    tier: tierName,
  }

  return perks.map((perk) => {
    const subject = t(`supportPerks.${perk}.subject`, { tier: tierName })

    return {
      link: t(`supportPerks.${perk}.action`),
      text: t.markup(`supportPerks.${perk}.body`, { ...values, mail: (chunks) => chunks, subject }),
      url: mailtoUrl({ address: CONTACT_EMAIL, subject }),
    }
  })
}

export const sendPurchaseConfirmationEmail = async ({
  delivery,
  order,
  recipient,
  tier,
  withdrawalConsent,
}: Readonly<{
  readonly delivery?: string
  readonly order: Pick<models.Order, "created_at" | "currency" | "id" | "invoice_number" | "metadata" | "total_amount">
  readonly recipient: Readonly<Pick<User["select"], "email" | "id">>
  readonly tier: License["select"]["tier"]
  readonly withdrawalConsent: boolean
}>): Promise<void> => {
  const locale = orderLocale(order.metadata)
  const currency = fieldsZodSchemas.currencyCode.parse(order.currency)
  const orderedAt = new Date(order.created_at)
  const [t, tierName] = await Promise.all([
    loadTranslator({ locale, namespace: NAMESPACES.EMAILS.PURCHASE_CONFIRMATION_EMAIL }),
    localizedTierName({ locale, tier }),
  ])
  const steps = [...(await nextSteps({ locale, userId: recipient.id })), ...(await supportSteps({ locale, tier, tierName }))]

  await sendEmail({
    idempotency: { purpose: LICENSE.EMAIL_PURPOSE.PURCHASE_CONFIRMATION, token: delivery ?? order.id },
    locale,
    namespace: NAMESPACES.EMAILS.PURCHASE_CONFIRMATION_EMAIL,
    react: createElement(PurchaseConfirmationEmail, {
      amount: fromMinorUnits({ currency, minorUnits: order.total_amount }),
      baseUrl: getRequest().url,
      currency,
      orderedAt,
      reference: order.invoice_number ?? order.id,
      refundDeadline: refundDeadline(orderedAt),
      steps,
      tierName,
      withdrawalConsent,
    }),
    subject: t("subject", { tier: tierName }),
    to: recipient.email,
  })
}
