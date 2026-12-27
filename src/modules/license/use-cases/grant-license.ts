import "@tanstack/react-start/server-only"

import { type SQL, and, eq, sql } from "drizzle-orm"
import { v7 } from "uuid"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"

import { LICENSE_STATUS, type LicenseTier } from "~/src/modules/license/license.constants"
import { license, revokedLicenseOrder } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { getLicense } from "~/src/modules/license/use-cases/get-license"
import type { Order } from "~/src/modules/order/order.types"
import type { User } from "~/src/modules/user/user.types"

const backfillPurchaseDate = async (userId: User["select"]["id"]): Promise<void> => {
  const current = await getLicense(userId)

  if (current?.purchaseCreatedAt.getTime() === 0 && current.polarOrderId) {
    const order = await polar.orders.get(current.polarOrderId)
    await db
      .update(license)
      .set({ purchaseCreatedAt: new Date(order.created_at) })
      .where(
        and(
          eq(license.userId, userId),
          eq(license.polarOrderId, current.polarOrderId),
          eq(license.purchaseCreatedAt, current.purchaseCreatedAt),
        ),
      )
  }
}

interface GrantLicenseInput {
  readonly polarCustomerId: License["select"]["polarCustomerId"]
  readonly polarOrderId: Order["select"]["id"]
  readonly purchaseCreatedAt: Date
  readonly tier: LicenseTier
  readonly userId: User["select"]["id"]
  readonly withdrawalConsentAt: Date | undefined
}

const timeOrNull = (date: Date | undefined): SQL => (date ? sql`${date.getTime()}` : sql`null`)

export const grantLicense = async ({
  polarCustomerId,
  polarOrderId,
  purchaseCreatedAt,
  tier,
  userId,
  withdrawalConsentAt,
}: GrantLicenseInput): Promise<void> => {
  await backfillPurchaseDate(userId)
  await db.run(sql`
    insert into ${license} (id, polar_customer_id, polar_order_id, purchase_created_at, tier, user_id, withdrawal_consent_at)
    select ${v7()}, ${polarCustomerId}, ${polarOrderId}, ${purchaseCreatedAt.getTime()}, ${tier}, ${userId}, ${timeOrNull(withdrawalConsentAt)}
    where not exists (select 1 from ${revokedLicenseOrder} where polar_order_id = ${polarOrderId})
    on conflict(user_id) do update set
      polar_customer_id = excluded.polar_customer_id,
      polar_order_id = excluded.polar_order_id,
      purchase_created_at = excluded.purchase_created_at,
      withdrawal_consent_at = excluded.withdrawal_consent_at,
      tier = excluded.tier,
      status = ${LICENSE_STATUS.ACTIVE},
      key = null,
      polar_license_key_id = null,
      activated_at = null,
      delivered_at = null,
      lesson_opened_at = null,
      opened_lesson_id = null,
      updated_at = ${Date.now()}
    where (license.polar_order_id is null or license.polar_order_id <> excluded.polar_order_id)
      and license.purchase_created_at < excluded.purchase_created_at
  `)
}
