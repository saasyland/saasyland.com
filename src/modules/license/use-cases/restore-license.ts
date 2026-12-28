import "@tanstack/react-start/server-only"

import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { LICENSE } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { orderUpgrade } from "~/src/modules/license/license.server"
import type { License } from "~/src/modules/license/license.types"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { upgradeLicense } from "~/src/modules/license/use-cases/upgrade-license"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

const isRestorable = (current: License["select"] | undefined): current is License["select"] & License["issuedKey"] =>
  Boolean(current?.polarLicenseKeyId) && current?.status !== LICENSE.STATUS.REFUNDED

const forgetRevokedOrder = (polarOrderId: Order["select"]["id"]) =>
  db.delete(revokedLicenseOrder).where(eq(revokedLicenseOrder.polarOrderId, polarOrderId))

const restorePurchase = async ({
  current,
  polarOrderId,
  userId,
}: {
  readonly current: License["select"] & License["issuedKey"]
  readonly polarOrderId: Order["select"]["id"]
  readonly userId: User["select"]["id"]
}): Promise<void> => {
  const revokedByThisOrder = and(
    eq(license.userId, userId),
    eq(license.polarOrderId, polarOrderId),
    eq(license.status, LICENSE.STATUS.REVOKED),
  )

  await polar.licenseKeys.update(current.polarLicenseKeyId, {
    limit_activations: LICENSE.ACTIVATION_LIMITS[current.tier],
    status: POLAR.LICENSE_KEY_STATUS.GRANTED,
  })
  await db.batch([forgetRevokedOrder(polarOrderId), db.update(license).set({ status: LICENSE.STATUS.ACTIVE }).where(revokedByThisOrder)])
}

const restoreOtherOrder = async ({
  current,
  polarOrderId,
  userId,
}: {
  readonly current: License["select"] | undefined
  readonly polarOrderId: Order["select"]["id"]
  readonly userId: User["select"]["id"]
}): Promise<void> => {
  const order = await polar.orders.get(polarOrderId)

  if (order.status === POLAR.ORDER_STATUS.REFUNDED) {
    return
  }

  await forgetRevokedOrder(polarOrderId)
  const upgrade = orderUpgrade(order)

  if (isRestorable(current) && upgrade && upgrade.origin.order === current.polarOrderId) {
    await upgradeLicense({ ...upgrade, polarOrderId, userId })
  }
}

export const restoreLicense = async ({
  polarOrderId,
  userId,
}: {
  readonly polarOrderId: Order["select"]["id"]
  readonly userId: User["select"]["id"]
}): Promise<void> => {
  const current = await getLicense(userId)

  if (current?.polarOrderId === polarOrderId) {
    if (isRestorable(current)) {
      await restorePurchase({ current, polarOrderId, userId })
    }

    return
  }

  await restoreOtherOrder({ current, polarOrderId, userId })
}
