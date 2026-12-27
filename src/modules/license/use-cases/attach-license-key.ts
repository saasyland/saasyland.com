import "@tanstack/react-start/server-only"

import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_LICENSE_KEY_STATUS } from "~/src/integrations/polar/polar.constants"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { upgradeOrigin } from "~/src/modules/license/license.upgrades"
import { licenseTierForProduct } from "~/src/modules/license/license.utils"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { isRevokedOrder } from "~/src/modules/license/use-cases/revoke-license"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

interface AttachLicenseKeyInput {
  readonly polarLicenseKeyId: NonNullable<License["select"]["polarLicenseKeyId"]>
  readonly polarOrderId: Order["select"]["id"]
  readonly userId: User["select"]["id"]
}

export const attachLicenseKey = async ({ polarLicenseKeyId, polarOrderId, userId }: AttachLicenseKeyInput): Promise<void> => {
  const current = await getLicense(userId)

  if (current?.polarOrderId === polarOrderId) {
    if (current.status === LICENSE_STATUS.ACTIVE) {
      const { key } = await polar.licenseKeys.get(polarLicenseKeyId)
      await db
        .update(license)
        .set({ key, polarLicenseKeyId })
        .where(and(eq(license.userId, userId), eq(license.polarOrderId, polarOrderId), eq(license.status, LICENSE_STATUS.ACTIVE)))
    }

    return
  }

  if (await isRevokedOrder(polarOrderId)) {
    return
  }

  const order = await polar.orders.get(polarOrderId)

  if (!licenseTierForProduct(order.product_id)) {
    return
  }

  const origin = upgradeOrigin(order.metadata)

  if (origin && origin.order === current?.polarOrderId) {
    await polar.licenseKeys.update(polarLicenseKeyId, { status: POLAR_LICENSE_KEY_STATUS.DISABLED })

    return
  }

  if (!current || new Date(order.created_at) > current.purchaseCreatedAt) {
    throw new Error("The license purchase has not been recorded yet")
  }
}
