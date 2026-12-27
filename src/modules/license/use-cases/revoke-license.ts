import "@tanstack/react-start/server-only"

import { type SQLWrapper, and, eq, ne } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LICENSE_STATUS, type RevokedLicenseStatus } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

interface RevokeLicenseInput {
  readonly polarOrderId: Order["select"]["id"]
  readonly status: RevokedLicenseStatus
  readonly userId: User["select"]["id"]
}

export const revokedOrder = (polarOrderId: SQLWrapper | string) =>
  db
    .select({ polarOrderId: revokedLicenseOrder.polarOrderId })
    .from(revokedLicenseOrder)
    .where(eq(revokedLicenseOrder.polarOrderId, polarOrderId))

export const isRevokedOrder = async (polarOrderId: Order["select"]["id"]): Promise<boolean> => {
  const rows = await revokedOrder(polarOrderId).limit(1)

  return rows.length > 0
}

export const revokeLicense = async ({ polarOrderId, status, userId }: RevokeLicenseInput): Promise<void> => {
  const matchingOrder = and(eq(license.userId, userId), eq(license.polarOrderId, polarOrderId), ne(license.status, LICENSE_STATUS.REFUNDED))
  await db.batch([
    db.insert(revokedLicenseOrder).values({ polarOrderId, userId }).onConflictDoNothing(),
    db.update(license).set({ status }).where(matchingOrder),
  ])
}
