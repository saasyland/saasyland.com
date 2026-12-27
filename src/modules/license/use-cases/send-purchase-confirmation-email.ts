import "@tanstack/react-start/server-only"

import { createElement } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"
import { createTranslator } from "use-intl"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { currencyCodeField } from "~/src/modules/_core/utils/zod-fields"
import { COURSES_STEP_NAMESPACE, LICENSE_EMAIL_PURPOSE, LICENSE_NAMESPACE, type LicenseTier } from "~/src/modules/license/license.constants"
import { refundDeadline } from "~/src/modules/license/license.refunds"
import { localizedTierName } from "~/src/modules/license/license.utils"
import { holdsCourseLicense } from "~/src/modules/license/use-cases/holds-course-license"
import { orderLocale } from "~/src/modules/order/order.utils"
import type { User } from "~/src/modules/user/user.types"

import { TIER_SUPPORT, TIER_SUPPORT_PERKS } from "~/src/data/license"

import { mailtoUrl } from "~/src/lib/browser/mailto"
import { localizedUrl } from "~/src/lib/seo/seo"

import type purchaseConfirmationMessages from "~/messages/en-US/emails.purchase-confirmation-email.json"
import type licenseMessages from "~/messages/en-US/pages.license.json"
import type coursesStepMessages from "~/messages/en-US/purchase-email.courses.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import {
  PURCHASE_CONFIRMATION_EMAIL_NAMESPACE,
  PurchaseConfirmationEmail,
  type PurchaseConfirmationLinks,
  type PurchaseConfirmationStep,
} from "~/src/presentation/emails/purchase-confirmation-email"
import { ROUTES } from "~/src/routes"

interface PurchaseConfirmation {
  readonly delivery?: string
  readonly order: Pick<models.Order, "created_at" | "currency" | "id" | "invoice_number" | "metadata" | "total_amount">
  readonly recipient: Readonly<Pick<User["select"], "email" | "id">>
  readonly tier: LicenseTier
  readonly withdrawalConsent: boolean
}

const confirmationLinks = (locale: SupportedLocale): PurchaseConfirmationLinks => ({
  account: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.APP.LICENSE }),
  docs: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.DOCS.CLI }),
  licence: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.LICENCE }),
  refunds: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.REFUNDS }),
  terms: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.TERMS }),
  withdrawal: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.WITHDRAWAL }),
})

const nextSteps = async ({
  locale,
  userId,
}: {
  readonly locale: SupportedLocale
  readonly userId: User["select"]["id"]
}): Promise<PurchaseConfirmationStep[]> => {
  if (await holdsCourseLicense(userId)) {
    const messages = await loadNamespace<typeof coursesStepMessages>({ locale, namespace: COURSES_STEP_NAMESPACE })
    const t = createTranslator({ locale, messages: { "purchase-email": { courses: messages } }, namespace: COURSES_STEP_NAMESPACE })

    return [{ link: t("link"), text: t("text"), url: localizedUrl({ baseUrl: getRequest().url, locale, pathname: ROUTES.COURSES }) }]
  }

  return []
}

const supportSteps = async ({
  locale,
  tier,
  tierName,
}: {
  readonly locale: SupportedLocale
  readonly tier: LicenseTier
  readonly tierName: string
}): Promise<PurchaseConfirmationStep[]> => {
  const perks = TIER_SUPPORT_PERKS[tier]

  if (perks.length === 0) {
    return []
  }

  const messages = await loadNamespace<typeof licenseMessages>({ locale, namespace: LICENSE_NAMESPACE })
  const t = createTranslator({ locale, messages: { pages: { license: messages } }, namespace: "pages.license.supportPerks" })
  const values = { days: TIER_SUPPORT.RESPONSE_BUSINESS_DAYS, email: CONTACT_EMAIL, minutes: TIER_SUPPORT.CALL_MINUTES, tier: tierName }

  return perks.map((perk) => {
    const subject = t(`${perk}.subject`, { tier: tierName })

    return {
      link: t(`${perk}.action`),
      text: t.markup(`${perk}.body`, { ...values, mail: (chunks) => chunks, subject }),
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
}: Readonly<PurchaseConfirmation>): Promise<void> => {
  const locale = orderLocale(order.metadata)
  const currency = currencyCodeField.parse(order.currency)
  const orderedAt = new Date(order.created_at)
  const [messages, tierName, courseSteps] = await Promise.all([
    loadNamespace<typeof purchaseConfirmationMessages>({ locale, namespace: PURCHASE_CONFIRMATION_EMAIL_NAMESPACE }),
    localizedTierName({ locale, tier }),
    nextSteps({ locale, userId: recipient.id }),
  ])
  const steps = [...courseSteps, ...(await supportSteps({ locale, tier, tierName }))]

  await sendEmail({
    idempotency: { purpose: LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION, token: delivery ?? order.id },
    react: createElement(PurchaseConfirmationEmail, {
      amount: fromMinorUnits({ currency, minorUnits: order.total_amount }),
      currency,
      links: confirmationLinks(locale),
      locale,
      messages,
      orderedAt,
      reference: order.invoice_number ?? order.id,
      refundDeadline: refundDeadline(orderedAt),
      steps,
      tierName,
      withdrawalConsent,
    }),
    subject: createTranslator({ locale, messages })("subject", { tier: tierName }),
    to: recipient.email,
  })
}
