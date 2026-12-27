import "@tanstack/react-start/server-only"

import type { models } from "@polar-sh/sdk/2026-10"
import { eq } from "drizzle-orm"
import * as zod from "zod"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_DISPUTE_STATUS, POLAR_ORDER_STATUS, POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"
import { isPolarStatus } from "~/src/integrations/polar/polar.errors"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { LICENSE_STATUS, type LICENSE_WEBHOOK_EVENTS, type LicenseTier } from "~/src/modules/license/license.constants"
import { licenseGrant, licenseTierForProduct, orderUpgradeSchema, withdrawalConsentAt } from "~/src/modules/license/license.utils"
import { attachLicenseKey } from "~/src/modules/license/use-cases/attach-license-key"
import { endLicenseOrder } from "~/src/modules/license/use-cases/end-license-order"
import { grantLicense } from "~/src/modules/license/use-cases/grant-license"
import { restoreLicense } from "~/src/modules/license/use-cases/restore-license"
import { isRevokedOrder } from "~/src/modules/license/use-cases/revoke-license"
import { sendPurchaseConfirmationEmail } from "~/src/modules/license/use-cases/send-purchase-confirmation-email"
import { sendUnmatchedOrderAlert } from "~/src/modules/license/use-cases/send-unmatched-order-alert"
import { upgradeLicense } from "~/src/modules/license/use-cases/upgrade-license"
import { orderDisputes } from "~/src/modules/order/order.disputes"
import type { Order } from "~/src/modules/order/order.types"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"

import { logger } from "~/src/lib/errors/logger"
import { attemptExpected } from "~/src/lib/errors/result"

type PolarCustomer = Pick<models.OrderCustomer, "external_id">

interface OrderEvent {
  readonly data: {
    readonly created_at: string
    readonly currency: string
    readonly custom_field_data?: models.Order["custom_field_data"]
    readonly customer: Pick<models.OrderCustomer, "email" | "external_id" | "name">
    readonly customer_id: string
    readonly id: string
    readonly invoice_number: models.Order["invoice_number"]
    readonly metadata: models.Order["metadata"]
    readonly product_id: string | null
    readonly status: models.OrderStatus
    readonly total_amount: number
  }
}

interface DisputeEvent {
  readonly data: Pick<models.Dispute, "order_id" | "status"> & { readonly customer: PolarCustomer }
}

interface BenefitGrantEvent {
  readonly data: {
    readonly customer: PolarCustomer
    readonly id: string
    readonly order_id: string | null
    readonly properties: models.BenefitGrantWebhook["properties"]
  }
}

const externalIdSchema = zod.string().min(1)

const accountRows = (userId: User["select"]["id"]) =>
  db.select({ email: user.email, id: user.id }).from(user).where(eq(user.id, userId)).limit(1)

const findAccount = async ({ external_id: externalId }: PolarCustomer): Promise<Pick<User["select"], "email" | "id"> | undefined> => {
  const userId = externalIdSchema.safeParse(externalId)
  const [account] = userId.success ? await accountRows(userId.data) : []

  return account
}

const findOrderAccount = async ({
  customer,
  orderId,
}: {
  readonly customer: PolarCustomer
  readonly orderId: Order["select"]["id"]
}): Promise<Pick<User["select"], "email" | "id"> | undefined> => {
  const account = await findAccount(customer)

  if (account) {
    return account
  }

  const current = await polar.orders.get(orderId)

  return findAccount(current.customer)
}

const listedDisputes = async (orderId: Order["select"]["id"]): Promise<readonly models.Dispute[]> => {
  const disputes = await attemptExpected({
    expected: [{ matches: (error) => isPolarStatus(error, HTTP_STATUS.FORBIDDEN), reason: POLAR_SCOPE.DISPUTES }],
    run: () => orderDisputes(orderId),
  })

  if (disputes.ok) {
    return disputes.value
  }

  logger.error({ details: { orderId, scope: disputes.reason }, error: disputes.error, event: LOG_EVENT.LICENSE.DISPUTES })

  return []
}

const DISPUTE_OUTCOMES: ReadonlySet<models.DisputeStatus> = new Set([POLAR_DISPUTE_STATUS.WON, POLAR_DISPUTE_STATUS.LOST])

const disputeOutcome = async (orderId: Order["select"]["id"]): Promise<models.DisputeStatus | undefined> => {
  const disputes = await listedDisputes(orderId)

  return disputes.find(({ status }) => DISPUTE_OUTCOMES.has(status))?.status
}

const settleDispute = async ({
  account,
  outcome,
  polarOrderId,
}: {
  readonly account: Pick<User["select"], "email" | "id">
  readonly outcome: models.DisputeStatus | undefined
  readonly polarOrderId: Order["select"]["id"]
}): Promise<void> => {
  if (outcome === POLAR_DISPUTE_STATUS.WON) {
    await restoreLicense({ polarOrderId, userId: account.id })

    return
  }

  await endLicenseOrder({ polarOrderId, recipient: account, status: LICENSE_STATUS.REVOKED })
}

const applyDisputeOutcome = async ({ data }: DisputeEvent): Promise<void> => {
  if (DISPUTE_OUTCOMES.has(data.status)) {
    const account = await findAccount(data.customer)

    if (account) {
      await settleDispute({ account, outcome: (await disputeOutcome(data.order_id)) ?? data.status, polarOrderId: data.order_id })
    }
  }
}

const upgradesLicense = async ({
  account,
  order,
}: {
  readonly account: Pick<User["select"], "email" | "id">
  readonly order: OrderEvent["data"]
}): Promise<boolean> => {
  const upgrade = orderUpgradeSchema.safeParse(order)

  return upgrade.success && (await upgradeLicense({ ...upgrade.data, polarOrderId: order.id, userId: account.id }))
}

const recordPurchase = async ({
  account,
  order,
  tier,
}: {
  readonly account: Pick<User["select"], "email" | "id">
  readonly order: OrderEvent["data"]
  readonly tier: LicenseTier
}): Promise<void> => {
  if (await isRevokedOrder(order.id)) {
    return
  }

  const consentAt = withdrawalConsentAt(order)

  if (!(await upgradesLicense({ account, order }))) {
    await grantLicense({
      polarCustomerId: order.customer_id,
      polarOrderId: order.id,
      purchaseCreatedAt: new Date(order.created_at),
      tier,
      userId: account.id,
      withdrawalConsentAt: consentAt,
    })
  }

  await sendPurchaseConfirmationEmail({ order, recipient: account, tier, withdrawalConsent: Boolean(consentAt) })
}

const recordPaidLicense = async ({ order, tier }: { readonly order: OrderEvent["data"]; readonly tier: LicenseTier }): Promise<void> => {
  const account = await findOrderAccount({ customer: order.customer, orderId: order.id })

  if (account) {
    await recordPurchase({ account, order, tier })

    return
  }

  logger.error({ details: { orderId: order.id }, event: LOG_EVENT.LICENSE.ORDER_WITHOUT_ACCOUNT })
  await sendUnmatchedOrderAlert({ order, tier })
}

export const licenseWebhookHandlers = {
  onBenefitGrantCreated: async ({ data }: BenefitGrantEvent): Promise<void> => {
    const grant = licenseGrant(data)
    const account = grant && (await findOrderAccount({ customer: data.customer, orderId: grant.orderId }))

    if (grant && account) {
      await attachLicenseKey({ polarLicenseKeyId: grant.licenseKeyId, polarOrderId: grant.orderId, userId: account.id })

      return
    }

    if (grant) {
      logger.error({ details: { grantId: data.id, orderId: grant.orderId }, event: LOG_EVENT.LICENSE.GRANT_WITHOUT_ACCOUNT })
    }
  },

  onBenefitGrantRevoked: async ({ data }: BenefitGrantEvent): Promise<void> => {
    const grant = licenseGrant(data)
    const account = grant && (await findAccount(data.customer))

    if (grant && account) {
      await settleDispute({ account, outcome: await disputeOutcome(grant.orderId), polarOrderId: grant.orderId })
    }
  },

  onDisputeCreated: applyDisputeOutcome,

  onDisputeUpdated: applyDisputeOutcome,

  onOrderPaid: async ({ data }: OrderEvent): Promise<void> => {
    const tier = licenseTierForProduct(data.product_id)

    if (tier) {
      await recordPaidLicense({ order: data, tier })
    }
  },

  onOrderRefunded: async ({ data }: OrderEvent): Promise<void> => {
    if (data.status === POLAR_ORDER_STATUS.REFUNDED && licenseTierForProduct(data.product_id)) {
      const account = await findAccount(data.customer)

      if (account) {
        await endLicenseOrder({ polarOrderId: data.id, recipient: account, status: LICENSE_STATUS.REFUNDED })
      }
    }
  },
} satisfies Record<keyof typeof LICENSE_WEBHOOK_EVENTS, unknown>
