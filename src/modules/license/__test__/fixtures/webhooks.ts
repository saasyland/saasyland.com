import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"

import { signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { actAs, startCheckout } from "~/src/modules/license/__test__/fixtures/checkout"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"
import type { User } from "~/src/modules/user/user.types"

import { signedPolarWebhook } from "~/src/lib/testing/lib/polar"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { grantPolarLicenseKey, payPolarCheckout } from "~/src/lib/testing/mocks/polar"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { ROUTES } from "~/src/routes"

export const CONSENT = { [LICENSE.CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: true }

const WEBHOOKS_URL = new URL(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`, TESTING.APP_URL)

export const postWebhook = async ({
  body,
  headers,
}: {
  readonly body: string
  readonly headers: Record<string, string>
}): Promise<number> => {
  const response = await auth.handler(new Request(WEBHOOKS_URL, { body, headers, method: HTTP.METHOD.POST }))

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
  tier = LICENSE.TIER.CORE,
}: {
  readonly browser?: Testing["browserState"]
  readonly buyer: Testing["checkoutBuyer"]
  readonly tier?: License["select"]["tier"]
}): Promise<models.Order> => {
  const checkout = await startCheckout({ ...browser, buyer, tier })

  return payPolarCheckout({ checkoutId: checkout.id, customFieldData: CONSENT })
}

export const currentLicense = async (buyer: Testing["checkoutBuyer"]) => {
  actAs({ buyer })
  const [{ license }, licenseKey] = await Promise.all([executeQuery(currentLicenseQuery), executeQuery(currentLicenseKeyQuery)])

  return license && { ...license, ...licenseKey }
}

export const emailSubjects = ({ email, purpose }: { readonly email: User["select"]["email"]; readonly purpose: string }): string[] =>
  getSentEmails(email)
    .filter(({ idempotencyKey }) => idempotencyKey?.startsWith(`${purpose}/`))
    .map(({ subject }) => matchedText(subject))

export const buyLicense = async ({
  browser = {},
  tier = LICENSE.TIER.CORE,
}: { readonly browser?: Testing["browserState"]; readonly tier?: License["select"]["tier"] } = {}) => {
  const buyer = await signUpAndVerify()
  const order = await paidOrder({ browser, buyer, tier })
  await deliver({ data: order, type: LICENSE.WEBHOOK_EVENTS.onOrderPaid })
  const grant = grantPolarLicenseKey({ order })
  await deliver({ data: grant, type: LICENSE.WEBHOOK_EVENTS.onBenefitGrantCreated })

  return { buyer, grant, order }
}

export const upgradeTo = async ({
  browser = {},
  buyer,
  tier,
}: {
  readonly browser?: Testing["browserState"]
  readonly buyer: Testing["checkoutBuyer"]
  readonly tier: License["select"]["tier"]
}) => {
  const checkout = await startCheckout({ ...browser, buyer, tier })

  return { checkout, order: payPolarCheckout({ checkoutId: checkout.id, customFieldData: CONSENT }) }
}
