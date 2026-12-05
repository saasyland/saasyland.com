import "@tanstack/react-start/server-only"

import { and, eq } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_LICENSE_KEY_STATUS } from "~/src/integrations/polar/polar.constants"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import { getLicense } from "~/src/modules/license/use-cases/get-license"

interface RestoreLicenseInput {
  readonly polarLicenseKeyId: string
  readonly polarOrderId: string
  readonly userId: string
}

export const restoreLicense = async ({ polarLicenseKeyId, polarOrderId, userId }: RestoreLicenseInput): Promise<void> => {
  const current = await getLicense(userId)

  if (
    current?.polarOrderId !== polarOrderId ||
    current.polarLicenseKeyId !== polarLicenseKeyId ||
    current.status === LICENSE_STATUS.REFUNDED
  ) {
    return
  }

  const revokedByThisOrder = and(
    eq(license.userId, userId),
    eq(license.polarOrderId, polarOrderId),
    eq(license.status, LICENSE_STATUS.REVOKED),
  )

  await polar.licenseKeys.update(polarLicenseKeyId, { status: POLAR_LICENSE_KEY_STATUS.GRANTED })
  await db.batch([
    db.delete(revokedLicenseOrder).where(eq(revokedLicenseOrder.polarOrderId, polarOrderId)),
    db.update(license).set({ status: LICENSE_STATUS.ACTIVE }).where(revokedByThisOrder),
  ])
}
