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

export const postWebhook = async ({
  body,
  headers,
}: {
  readonly body: string
  readonly headers: Record<string, string>
}): Promise<number> => {
  const response = await auth.handler(new Request(WEBHOOKS_URL, { body, headers, method: "POST" }))

  return response.status
}

export const deliver = ({
  data,
  signing = {},
  type,
}: {
  readonly data: models.BenefitGrantWebhook | models.Dispute | models.Order
  readonly signing?: { secret?: string; sentAt?: Date }
  readonly type: models.WebhookEventType
}): Promise<number> => {
  const { body, headers } = signedPolarWebhook({ data, secret: env.POLAR_WEBHOOK_SECRET, type, ...signing })

  return postWebhook({ body, headers })
}

export const paidOrder = async ({
  browser = {},
  buyer,
  tier = LICENSE_TIER.CORE,
}: {
  readonly browser?: BrowserState
  readonly buyer: Buyer
  readonly tier?: LicenseTier
}): Promise<models.Order> => {
  const checkout = await startCheckout({ ...browser, buyer, tier })

  return payPolarCheckout({ checkoutId: checkout.id, customFieldData: CONSENT })
}

export const currentLicense = async (buyer: Buyer) => {
  actAs({ buyer })
  const [{ license }, { key }] = await Promise.all([executeQuery(currentLicenseQuery), executeQuery(currentLicenseKeyQuery)])

  return license && { ...license, key }
}

export const emailSubjects = ({ email, purpose }: { readonly email: string; readonly purpose: string }): string[] =>
  getSentEmails(email)
    .filter(({ idempotencyKey }) => idempotencyKey?.startsWith(`${purpose}/`) === true)
    .map(({ subject }) => matchedText(subject))

export const buyLicense = async ({
  browser = {},
  tier = LICENSE_TIER.CORE,
}: { readonly browser?: BrowserState; readonly tier?: LicenseTier } = {}) => {
  const buyer = await signUpAndVerify()
  const order = await paidOrder({ browser, buyer, tier })
  await deliver({ data: order, type: LICENSE_WEBHOOK_EVENTS.onOrderPaid })
  const grant = grantPolarLicenseKey({ order })
  await deliver({ data: grant, type: LICENSE_WEBHOOK_EVENTS.onBenefitGrantCreated })

  return { buyer, grant, order }
}

export const upgradeTo = async ({
  browser = {},
  buyer,
  tier,
}: {
  readonly browser?: BrowserState
  readonly buyer: Buyer
  readonly tier: LicenseTier
}) => {
  const checkout = await startCheckout({ ...browser, buyer, tier })

  return { checkout, order: payPolarCheckout({ checkoutId: checkout.id, customFieldData: CONSENT }) }
}
