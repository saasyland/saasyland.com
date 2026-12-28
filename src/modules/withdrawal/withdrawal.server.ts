import "@tanstack/react-start/server-only"

import { type SQL, type SQLWrapper, and, eq, or, sql } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LICENSE } from "~/src/modules/license/license.constants"
import { refundEligibility } from "~/src/modules/license/license.refunds"
import { license } from "~/src/modules/license/license.schema"
import { order } from "~/src/modules/order/order.schema"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

const activeContracts = (match: SQL | undefined) =>
  db
    .select({
      deliveredAt: license.deliveredAt,
      email: user.email,
      lessonOpenedAt: license.lessonOpenedAt,
      licenseId: license.id,
      polarOrderId: license.polarOrderId,
      purchaseCreatedAt: license.purchaseCreatedAt,
      reference: sql<string>`coalesce(${order.invoiceNumber}, ${license.polarOrderId}, ${license.id})`,
      tier: license.tier,
      userId: user.id,
      withdrawalConsentAt: license.withdrawalConsentAt,
    })
    .from(license)
    .innerJoin(user, eq(user.id, license.userId))
    .leftJoin(order, eq(order.id, license.polarOrderId))
    .where(and(eq(license.status, LICENSE.STATUS.ACTIVE), match))
    .limit(1)

export const accountContract = async (userId: User["select"]["id"]) => {
  const [contract] = await activeContracts(eq(license.userId, userId))

  return contract
}

const sameText = ({ column, value }: { readonly column: SQLWrapper; readonly value: string }): SQL =>
  sql`lower(${column}) = ${value.toLowerCase()}`

export const matchContract = async ({
  claim: { email, reference, userId },
  now,
}: {
  readonly claim: Pick<Withdrawal["insert"], "email" | "reference" | "userId">
  readonly now: Date
}) => {
  const contracts = await activeContracts(
    or(sameText({ column: license.polarOrderId, value: reference }), sameText({ column: order.invoiceNumber, value: reference })),
  )
  const contract = contracts.find((candidate) => candidate.userId === userId || candidate.email.toLowerCase() === email.toLowerCase())

  return (
    contract && {
      eligibility: refundEligibility({ ...contract, now }).kind,
      licenseId: contract.licenseId,
      polarOrderId: contract.polarOrderId,
      tier: contract.tier,
      userId: contract.userId,
    }
  )
}
