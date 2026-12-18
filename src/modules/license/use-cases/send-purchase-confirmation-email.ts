import "@tanstack/react-start/server-only"

import { createElement } from "react"

import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"
import { createTranslator } from "use-intl"

import { sendEmail } from "~/src/integrations/resend/resend.utils"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { fromMinorUnits } from "~/src/modules/_core/utils/currency"
import { holdsCourseAccess } from "~/src/modules/lesson/lesson.access"
import { LICENSE_EMAIL_PURPOSE, type LicenseTier } from "~/src/modules/license/license.constants"
import { refundDeadline } from "~/src/modules/license/license.refunds"
import { localizedTierName, orderCurrencySchema } from "~/src/modules/license/license.utils"
import { orderLocale } from "~/src/modules/order/order.utils"

import { TIER_SUPPORT, TIER_SUPPORT_PERKS } from "~/src/data/license"

import { mailtoUrl } from "~/src/lib/mailto"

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

const COURSES_STEP_NAMESPACE = "purchase-email.courses"
const LICENSE_NAMESPACE = "pages.license"

type PaidOrder = Pick<models.Order, "created_at" | "currency" | "id" | "invoice_number" | "metadata" | "total_amount">

interface PurchaseConfirmation {
  readonly delivery?: string
  readonly order: PaidOrder
  readonly recipient: Readonly<{ email: string; id: string }>
  readonly tier: LicenseTier
  readonly withdrawalConsent: boolean
}

const absoluteUrl = ({ locale, pathname }: { readonly locale: SupportedLocale; readonly pathname: string }): string =>
  new URL(localizePathname({ locale, pathname }), getRequest().url).toString()

const confirmationLinks = (locale: SupportedLocale): PurchaseConfirmationLinks => ({
  account: absoluteUrl({ locale, pathname: ROUTES.APP.LICENSE }),
  docs: absoluteUrl({ locale, pathname: ROUTES.DOCS.CLI }),
  licence: absoluteUrl({ locale, pathname: ROUTES.LICENCE }),
  refunds: absoluteUrl({ locale, pathname: ROUTES.REFUNDS }),
  terms: absoluteUrl({ locale, pathname: ROUTES.TERMS }),
  withdrawal: absoluteUrl({ locale, pathname: ROUTES.WITHDRAWAL }),
})

const nextSteps = async ({
  locale,
  userId,
}: {
  readonly locale: SupportedLocale
  readonly userId: string
}): Promise<PurchaseConfirmationStep[]> => {
  if (!(await holdsCourseAccess(userId))) {
    return []
  }

  const messages = await loadNamespace<typeof coursesStepMessages>({ locale, namespace: COURSES_STEP_NAMESPACE })
  const t = createTranslator({ locale, messages: { "purchase-email": { courses: messages } }, namespace: COURSES_STEP_NAMESPACE })

  return [{ link: t("link"), text: t("text"), url: absoluteUrl({ locale, pathname: ROUTES.COURSES }) }]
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
  const currency = orderCurrencySchema.parse(order.currency)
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
