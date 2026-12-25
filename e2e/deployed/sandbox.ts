import { createPolarCore, type models } from "@polar-sh/sdk/2026-10"
import { createBenefitGrantsService } from "@polar-sh/sdk/2026-10/services/benefit_grants"
import { createLicenseKeysService } from "@polar-sh/sdk/2026-10/services/license_keys"
import { createOrdersService } from "@polar-sh/sdk/2026-10/services/orders"
import { createRefundsService } from "@polar-sh/sdk/2026-10/services/refunds"
import * as zod from "zod"

import { POLAR_SERVER } from "~/src/integrations/polar/polar.boot"
import { POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"
import { askPolarWithinLimit } from "~/src/integrations/polar/polar.rate-limit"

import { JOURNEY_SETTINGS } from "~/e2e/deployed/settings"

const REFUND_REASON: models.RefundCreate["reason"] = "customer_request"

const polar = createPolarCore({ accessToken: JOURNEY_SETTINGS.POLAR_ACCESS_TOKEN, environment: POLAR_SERVER.SANDBOX })
const benefitGrants = createBenefitGrantsService(polar)
const licenseKeys = createLicenseKeysService(polar)
const orders = createOrdersService(polar)
const refunds = createRefundsService(polar)

const licenseKeyGrantSchema = zod.object({ license_key_id: zod.string() })

export type OrderLicenseKey = Pick<models.LicenseKeyRead, "id" | "limit_activations" | "status">

export const accountOrders = (userId: string): Promise<models.Order[]> =>
  askPolarWithinLimit(() => Array.fromAsync(orders.iterList({ external_customer_id: userId })))

export const orderLicenseKey = async ({
  orderId,
  userId,
}: {
  readonly orderId: string
  readonly userId: string
}): Promise<OrderLicenseKey> => {
  const grants = await askPolarWithinLimit(() => Array.fromAsync(benefitGrants.iterList({ external_customer_id: userId })))
  const grant = grants.find(({ order_id: grantOrderId }) => grantOrderId === orderId)
  const { license_key_id: licenseKeyId } = licenseKeyGrantSchema.parse(grant?.properties)
  const { id, limit_activations: limitActivations, status } = await askPolarWithinLimit(() => licenseKeys.get(licenseKeyId))

  return { id, limit_activations: limitActivations, status }
}

export const refundOrder = async ({ id, net_amount: netAmount, refunded_amount: refundedAmount }: models.Order): Promise<void> => {
  await askPolarWithinLimit(() =>
    refunds.create({ amount: netAmount - refundedAmount, order_id: id, reason: REFUND_REASON, revoke_benefits: true }),
  )
}

export const refundPaidOrders = async (userId: string): Promise<void> => {
  const placed = await accountOrders(userId)
  const paid = placed.filter(({ status }) => status === POLAR_ORDER_STATUS.PAID)

  await Promise.all(paid.map((order) => refundOrder(order)))
}
