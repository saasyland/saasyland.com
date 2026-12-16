import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { signedPolarWebhook } from "~/src/platform/testing/lib/polar"
import { executeQuery } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import { grantPolarLicenseKey, payPolarCheckout } from "~/src/platform/testing/mocks/polar"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { type BrowserState, type Buyer, actAs, startCheckout } from "~/src/modules/license/__test__/fixtures/checkout"
import { LICENSE_CHECKOUT_FIELD, LICENSE_TIER, LICENSE_WEBHOOK_EVENTS, type LicenseTier } from "~/src/modules/license/license.constants"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { ROUTES } from "~/src/routes"

export const CONSENT = { [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: true }

const WEBHOOKS_URL = new URL(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`, TEST_APP_URL)

export const postWebhook = async (body: string, headers: Record<string, string>): Promise<number> => {
  const response = await auth.handler(new Request(WEBHOOKS_URL, { body, headers, method: "POST" }))

  return response.status
}

export const deliver = (
  type: models.WebhookEventType,
  data: models.BenefitGrantWebhook | models.Dispute | models.Order,
  signing: { secret?: string; sentAt?: Date } = {},
): Promise<number> => {
  const { body, headers } = signedPolarWebhook({ data, secret: env.POLAR_WEBHOOK_SECRET, type, ...signing })

  return postWebhook(body, headers)
}

export const paidOrder = async (buyer: Buyer, tier: LicenseTier = LICENSE_TIER.CORE, browser: BrowserState = {}): Promise<models.Order> => {
  const checkout = await startCheckout(buyer, { tier, ...browser })

  return payPolarCheckout(checkout.id, CONSENT)
}

export const currentLicense = async (buyer: Buyer) => {
  actAs(buyer)
  const [{ license }, { key }] = await Promise.all([executeQuery(currentLicenseQuery), executeQuery(currentLicenseKeyQuery)])

  return license && { ...license, key }
}

export const emailSubjects = (email: string, purpose: string): string[] =>
  getSentEmails(email)
    .filter(({ idempotencyKey }) => idempotencyKey?.startsWith(`${purpose}/`) === true)
    .map(({ subject }) => matchedText(subject))

export const buyLicense = async (tier: LicenseTier = LICENSE_TIER.CORE, browser: BrowserState = {}) => {
  const buyer = await signUpAndVerify()
  const order = await paidOrder(buyer, tier, browser)
  await deliver(LICENSE_WEBHOOK_EVENTS.onOrderPaid, order)
  const grant = grantPolarLicenseKey(order)
  await deliver(LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated, grant)

  return { buyer, grant, order }
}

export const upgradeTo = async (buyer: Buyer, tier: LicenseTier, browser: BrowserState = {}) => {
  const checkout = await startCheckout(buyer, { tier, ...browser })

  return { checkout, order: payPolarCheckout(checkout.id, CONSENT) }
}
