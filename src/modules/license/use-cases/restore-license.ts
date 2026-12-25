import "@tanstack/react-start/server-only"

import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_LICENSE_KEY_STATUS, POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"

import { LICENSE_ACTIVATION_LIMITS, LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { orderUpgradeSchema } from "~/src/modules/license/license.utils"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import { upgradeLicense } from "~/src/modules/license/use-cases/upgrade-license"

interface RestoreLicenseInput {
  readonly polarOrderId: string
  readonly userId: string
}

type KeyedLicense = License["select"] & { readonly polarLicenseKeyId: string }

const isRestorable = (current: License["select"] | undefined): current is KeyedLicense =>
  typeof current?.polarLicenseKeyId === "string" && current.status !== LICENSE_STATUS.REFUNDED

const forgetRevokedOrder = (polarOrderId: string) =>
  db.delete(revokedLicenseOrder).where(eq(revokedLicenseOrder.polarOrderId, polarOrderId))

const restorePurchase = async ({
  current,
  restoreLicenseInput: { polarOrderId, userId },
}: {
  readonly current: KeyedLicense
  readonly restoreLicenseInput: RestoreLicenseInput
}): Promise<void> => {
  const revokedByThisOrder = and(
    eq(license.userId, userId),
    eq(license.polarOrderId, polarOrderId),
    eq(license.status, LICENSE_STATUS.REVOKED),
  )

  await polar.licenseKeys.update(current.polarLicenseKeyId, {
    limit_activations: LICENSE_ACTIVATION_LIMITS[current.tier],
    status: POLAR_LICENSE_KEY_STATUS.GRANTED,
  })
  await db.batch([forgetRevokedOrder(polarOrderId), db.update(license).set({ status: LICENSE_STATUS.ACTIVE }).where(revokedByThisOrder)])
}

const restoreOtherOrder = async ({
  current,
  restoreLicenseInput: { polarOrderId, userId },
}: {
  readonly current: License["select"] | undefined
  readonly restoreLicenseInput: RestoreLicenseInput
}): Promise<void> => {
  const order = await polar.orders.get(polarOrderId)

  if (order.status === POLAR_ORDER_STATUS.REFUNDED) {
    return
  }

  await forgetRevokedOrder(polarOrderId)
  const upgrade = orderUpgradeSchema.safeParse(order)

  if (isRestorable(current) && upgrade.success && upgrade.data.origin.order === current.polarOrderId) {
    await upgradeLicense({ ...upgrade.data, polarOrderId, userId })
  }
}

export const restoreLicense = async (input: RestoreLicenseInput): Promise<void> => {
  const current = await getLicense(input.userId)

  if (current?.polarOrderId === input.polarOrderId) {
    if (isRestorable(current)) {
      await restorePurchase({ current, restoreLicenseInput: input })
    }

    return
  }

  await restoreOtherOrder({ current, restoreLicenseInput: input })
}
