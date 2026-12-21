import { PolarClientError } from "@polar-sh/sdk"
import type { models } from "@polar-sh/sdk/2026-10"
import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_ORDER_STATUS, POLAR_PAGE_SIZE } from "~/src/integrations/polar/polar.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import { recordRequestAuditEvent } from "~/src/modules/audit-log/use-cases/record-audit-event"
import {
  LICENSE_ASSIGNMENT_REFUSAL,
  LICENSE_MUTATION_KEYS,
  LICENSE_STAFF_RATE_LIMIT_KIND,
  LICENSE_STATUS,
} from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { grantedLicenseKeyId, licenseTierForProduct, withdrawalConsentAt } from "~/src/modules/license/license.utils"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { attachLicenseKey } from "~/src/modules/license/use-cases/attach-license-key"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { grantLicense } from "~/src/modules/license/use-cases/grant-license"
import { sendPurchaseConfirmationEmail } from "~/src/modules/license/use-cases/send-purchase-confirmation-email"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { user } from "~/src/modules/user/user.schema"

const isPolarRefusal = ({ error, status }: { readonly error: unknown; readonly status: number }): boolean =>
  error instanceof PolarClientError && error.statusCode === status

const rethrowMissing = (error: unknown): never => {
  if (isPolarRefusal({ error, status: HTTP_STATUS.NOT_FOUND })) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  throw error
}

const accountOf = async (userId: string) => {
  const [account] = await db.select({ email: user.email, id: user.id, name: user.name }).from(user).where(eq(user.id, userId)).limit(1)

  if (!account) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  return account
}

const licenceOrderOf = async (orderId: string) => {
  const order = await polar.orders.get(orderId).catch(rethrowMissing)
  const tier = licenseTierForProduct(order.product_id)

  if (tier === undefined) {
    throw new AppError(ERROR_CODES.NOT_FOUND)
  }

  if (order.status !== POLAR_ORDER_STATUS.PAID) {
    throw new AppError(ERROR_CODES.CONFLICT)
  }

  return { order, tier }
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
  readonly userId: string
}): Promise<boolean> => {
  if (customer.external_id === userId) {
    return true
  }

  try {
    await polar.customers.update(customerId, { external_id: userId })

    return true
  } catch (error) {
    if (isPolarRefusal({ error, status: HTTP_STATUS.UNPROCESSABLE_CONTENT })) {
      return false
    }

    throw error
  }
}

const issuedKeyId = async ({ customer_id: customerId, id }: models.Order): Promise<string | undefined> => {
  const grants = await Array.fromAsync(polar.benefitGrants.iterList({ customer_id: customerId, is_granted: true, limit: POLAR_PAGE_SIZE }))

  return grants
    .filter((grant) => grant.order_id === id)
    .map((grant) => grantedLicenseKeyId(grant))
    .find((licenseKeyId) => licenseKeyId !== undefined)
}

const attachIssuedKey = async ({ order, userId }: { readonly order: models.Order; readonly userId: string }): Promise<void> => {
  const polarLicenseKeyId = await issuedKeyId(order)

  if (polarLicenseKeyId !== undefined) {
    await attachLicenseKey({ polarLicenseKeyId, polarOrderId: order.id, userId })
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
      return { refused: LICENSE_ASSIGNMENT_REFUSAL.ACCOUNT_LICENSED }
    }

    if (!(await linkCustomer({ order, userId }))) {
      return { refused: LICENSE_ASSIGNMENT_REFUSAL.CUSTOMER_LINKED }
    }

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

    if (granted?.polarOrderId !== order.id) {
      throw new AppError(ERROR_CODES.CONFLICT)
    }

    await attachIssuedKey({ order, userId })
    await sendPurchaseConfirmationEmail({ order, recipient: account, tier, withdrawalConsent: consentAt !== undefined })
    await recordRequestAuditEvent({ action: AUDIT_LOG_ACTION.ASSIGN_LICENSE, actorId: auth.user.id, targetId: order.id })

    return { account: { email: account.email, name: account.name } }
  })

export const assignUnlicensedOrderMutation = mutationOptions({
  mutationFn: (data: License["assignUnlicensedOrder"]) => assignUnlicensedOrder({ data }),
  mutationKey: LICENSE_MUTATION_KEYS.ASSIGN_ORDER,
})
