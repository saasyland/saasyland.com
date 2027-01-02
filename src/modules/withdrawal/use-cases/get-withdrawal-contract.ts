import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, desc, eq } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { refundEligibility } from "~/src/modules/license/license.refunds"
import { license } from "~/src/modules/license/license.schema"
import type { User } from "~/src/modules/user/user.types"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import { withdrawal } from "~/src/modules/withdrawal/withdrawal.schema"
import { accountContract } from "~/src/modules/withdrawal/withdrawal.server"

const latestWithdrawal = async (userId: User["select"]["id"]) => {
  const [latest] = await db
    .select({ createdAt: withdrawal.createdAt })
    .from(withdrawal)
    .innerJoin(license, and(eq(license.id, withdrawal.licenseId), eq(license.polarOrderId, withdrawal.polarOrderId)))
    .where(eq(license.userId, userId))
    .orderBy(desc(withdrawal.createdAt))
    .limit(1)

  return latest
}

export const getWithdrawalContract = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .handler(async ({ context }) => {
    const { user } = context.auth
    const [contract, latest] = await Promise.all([accountContract(user.id), latestWithdrawal(user.id)])

    return {
      contract: contract && {
        eligibility: refundEligibility({ ...contract, now: new Date() }),
        email: user.email,
        name: user.name,
        purchasedAt: contract.purchaseCreatedAt,
        receivedAt: latest?.createdAt,
        reference: contract.reference,
        tier: contract.tier,
      },
    }
  })

export const withdrawalContractQuery = queryOptions({
  queryFn: () => getWithdrawalContract(),
  queryKey: WITHDRAWAL.QUERY_KEYS.CONTRACT,
})
