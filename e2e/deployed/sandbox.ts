import { createPolarCore, type models } from "@polar-sh/sdk/2026-10"
import { createBenefitGrantsService } from "@polar-sh/sdk/2026-10/services/benefit_grants"
import { createLicenseKeysService } from "@polar-sh/sdk/2026-10/services/license_keys"
import { createOrdersService } from "@polar-sh/sdk/2026-10/services/orders"
import { createRefundsService } from "@polar-sh/sdk/2026-10/services/refunds"

import { POLAR_SERVER } from "~/src/integrations/polar/polar.boot"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { askPolarWithinLimit } from "~/src/integrations/polar/polar.rate-limit"

import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

import { JOURNEY_SETTINGS } from "~/e2e/deployed/settings"
import { e2eZodSchemas } from "~/e2e/e2e.zod"

const REFUND_REASON: models.RefundCreate["reason"] = "customer_request"

const polar = createPolarCore({ accessToken: JOURNEY_SETTINGS.POLAR_ACCESS_TOKEN, environment: POLAR_SERVER.SANDBOX })
const benefitGrants = createBenefitGrantsService(polar)
const licenseKeys = createLicenseKeysService(polar)
const orders = createOrdersService(polar)
const refunds = createRefundsService(polar)

export const accountOrders = (userId: string): Promise<models.Order[]> =>
  askPolarWithinLimit(() => Array.fromAsync(orders.iterList({ external_customer_id: userId })))

export const orderLicenseKey = async ({
  orderId,
  userId,
}: {
  readonly orderId: Order["select"]["id"]
  readonly userId: User["select"]["id"]
}) => {
  const grants = await askPolarWithinLimit(() => Array.fromAsync(benefitGrants.iterList({ external_customer_id: userId })))
  const grant = grants.find((candidate) => candidate.order_id === orderId)
  const properties = e2eZodSchemas.licenseKeyGrant.parse(grant?.properties)
  const licenseKey = await askPolarWithinLimit(() => licenseKeys.get(properties.license_key_id))

  return { id: licenseKey.id, limit_activations: licenseKey.limit_activations, status: licenseKey.status }
}

export const refundOrder = async (order: models.Order): Promise<void> => {
  await askPolarWithinLimit(() =>
    refunds.create({
      amount: order.net_amount - order.refunded_amount,
      order_id: order.id,
      reason: REFUND_REASON,
      revoke_benefits: true,
    }),
  )
}

export const refundPaidOrders = async (userId: string): Promise<void> => {
  const placed = await accountOrders(userId)
  const paid = placed.filter(({ status }) => status === POLAR.ORDER_STATUS.PAID)

  await Promise.all(paid.map((order) => refundOrder(order)))
}
