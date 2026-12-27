import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_ORDER_STATUS, POLAR_PAGE_SIZE } from "~/src/integrations/polar/polar.constants"
import { askPolar, isPolarStatus } from "~/src/integrations/polar/polar.errors"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import { LICENSE_MUTATION_KEYS, LICENSE_STAFF_RATE_LIMIT_KIND, LICENSE_STATUS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { licenseGrant, licenseTierForProduct, withdrawalConsentAt } from "~/src/modules/license/license.utils"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { attachLicenseKey } from "~/src/modules/license/use-cases/attach-license-key"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { grantLicense } from "~/src/modules/license/use-cases/grant-license"
import { sendPurchaseConfirmationEmail } from "~/src/modules/license/use-cases/send-purchase-confirmation-email"
import type { Order } from "~/src/modules/order/order.types"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"

import { attemptExpected } from "~/src/lib/errors/result"

const accountOf = async (userId: User["select"]["id"]) =>
  foundRow(await db.select({ email: user.email, id: user.id, name: user.name }).from(user).where(eq(user.id, userId)).limit(1))

const licenceOrderOf = async (orderId: Order["select"]["id"]) => {
  const order = await askPolar(() => polar.orders.get(orderId))
  const tier = licenseTierForProduct(order.product_id)

  if (tier && order.status === POLAR_ORDER_STATUS.PAID) {
    return { order, tier }
  }

  throw new AppError(tier ? ERROR_CODES.CONFLICT : ERROR_CODES.NOT_FOUND)
}

const holdsAnotherLicence = ({
  current,
  order,
}: {
  readonly current: License["select"] | undefined
  readonly order: models.Order
}): boolean => {
  if (!current || current.polarOrderId === order.id) {
    return false
  }

  return current.status === LICENSE_STATUS.ACTIVE || current.purchaseCreatedAt >= new Date(order.created_at)
}

const linkCustomer = async ({
  order: { customer, customer_id: customerId },
  userId,
}: {
  readonly order: models.Order
  readonly userId: User["select"]["id"]
}): Promise<void> => {
  if (customer.external_id === userId) {
    return
  }

  const linked = await attemptExpected({
    expected: [{ matches: (error) => isPolarStatus(error, HTTP_STATUS.UNPROCESSABLE_CONTENT), reason: ERROR_CODES.CUSTOMER_LINKED }],
    run: () => polar.customers.update(customerId, { external_id: userId }),
  })

  if (linked.ok) {
    return
  }

  throw new AppError(linked.reason)
}

const issuedGrant = async ({ customer_id: customerId, id }: models.Order) => {
  const grants = await Array.fromAsync(polar.benefitGrants.iterList({ customer_id: customerId, is_granted: true, limit: POLAR_PAGE_SIZE }))

  return grants.map((grant) => licenseGrant(grant)).find((grant) => grant?.orderId === id)
}

const attachIssuedKey = async ({
  order,
  userId,
}: {
  readonly order: models.Order
  readonly userId: User["select"]["id"]
}): Promise<void> => {
  const grant = await issuedGrant(order)

  if (grant) {
    await attachLicenseKey({ polarLicenseKeyId: grant.licenseKeyId, polarOrderId: grant.orderId, userId })
  }
}

export const assignUnlicensedOrder = createServerFn({ method: "POST" })
  .middleware([
    withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: LICENSE_STAFF_RATE_LIMIT_KIND.ASSIGN_ORDER }),
    authorized({ license: ["assign"] }),
  ])
  .validator((input: License["assignUnlicensedOrder"]) => licenseZodSchemas.assignUnlicensedOrder.parse(input))
  .handler(async ({ context: { auth }, data: { orderId, userId } }) => {
    const [account, { order, tier }] = await Promise.all([accountOf(userId), licenceOrderOf(orderId)])

    if (holdsAnotherLicence({ current: await getLicense(userId), order })) {
      throw new AppError(ERROR_CODES.ACCOUNT_LICENSED)
    }

    await linkCustomer({ order, userId })

    const consentAt = withdrawalConsentAt(order)
    await grantLicense({
      polarCustomerId: order.customer_id,
      polarOrderId: order.id,
      purchaseCreatedAt: new Date(order.created_at),
      tier,
      userId,
      withdrawalConsentAt: consentAt,
    })

    const granted = await getLicense(userId)

    if (granted?.polarOrderId === order.id) {
      await attachIssuedKey({ order, userId })
      await sendPurchaseConfirmationEmail({ order, recipient: account, tier, withdrawalConsent: Boolean(consentAt) })
      await recordRequestAuditEvent({ action: AUDIT_LOG_ACTION.ASSIGN_LICENSE, actorId: auth.user.id, targetId: order.id })

      return { email: account.email, name: account.name }
    }

    throw new AppError(ERROR_CODES.CONFLICT)
  })

export const assignUnlicensedOrderMutation = mutationOptions({
  mutationFn: (data: License["assignUnlicensedOrder"]) => assignUnlicensedOrder({ data }),
  mutationKey: LICENSE_MUTATION_KEYS.ASSIGN_ORDER,
})
