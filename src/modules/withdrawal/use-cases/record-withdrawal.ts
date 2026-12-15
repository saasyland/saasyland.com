import "@tanstack/react-start/server-only"

import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { RECIPIENT_LIMIT_REACHED } from "~/src/modules/rate-limit/rate-limit.constants"
import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"
import { sendWithdrawalAcknowledgement } from "~/src/modules/withdrawal/use-cases/send-withdrawal-acknowledgement"
import { type WithdrawalNotification, sendWithdrawalNotification } from "~/src/modules/withdrawal/use-cases/send-withdrawal-notification"
import { WITHDRAWAL_ELIGIBILITY, WITHDRAWAL_EMAIL_PURPOSE, type WithdrawalChannel } from "~/src/modules/withdrawal/withdrawal.constants"
import type { MatchedContract } from "~/src/modules/withdrawal/withdrawal.contracts"
import { withdrawal } from "~/src/modules/withdrawal/withdrawal.schema"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { describeError, logError, logWarning } from "~/src/lib/log"

interface WithdrawalStatement {
  readonly channel: WithdrawalChannel
  readonly contract: MatchedContract | undefined
  readonly email: string
  readonly locale: SupportedLocale
  readonly name: string
  readonly origin: string
  readonly reference: string
  readonly userId: string | undefined
}

interface WithdrawalReceipt {
  readonly acknowledged: boolean
  readonly email: string
  readonly name: string
  readonly reference: string
  readonly submittedAt: Date
}

const acknowledge = async (statement: Withdrawal["select"]): Promise<Withdrawal["select"]> => {
  if (!(await withinRecipientRateLimit({ kind: WITHDRAWAL_EMAIL_PURPOSE.WITHDRAWAL_ACKNOWLEDGEMENT, recipient: statement.email }))) {
    logWarning({
      message: RECIPIENT_LIMIT_REACHED,
      purpose: WITHDRAWAL_EMAIL_PURPOSE.WITHDRAWAL_ACKNOWLEDGEMENT,
      withdrawalId: statement.id,
    })
    return statement
  }

  try {
    await sendWithdrawalAcknowledgement(statement)
  } catch (error) {
    logError({ error: describeError(error), message: "the withdrawal acknowledgement was not sent", withdrawalId: statement.id })
    return statement
  }

  const acknowledgedAt = new Date()
  await db.update(withdrawal).set({ acknowledgedAt }).where(eq(withdrawal.id, statement.id))

  return { ...statement, acknowledgedAt }
}

const notifyOwner = async (notification: WithdrawalNotification): Promise<void> => {
  try {
    await sendWithdrawalNotification(notification)
  } catch (error) {
    logError({
      error: describeError(error),
      message: "the owner notification of a withdrawal was not sent",
      withdrawalId: notification.statement.id,
    })
  }
}

export const recordWithdrawal = async ({ contract, origin, userId, ...statement }: WithdrawalStatement): Promise<WithdrawalReceipt> => {
  const row = await db
    .insert(withdrawal)
    .values({
      ...statement,
      eligibility: contract?.eligibility ?? WITHDRAWAL_ELIGIBILITY.UNMATCHED,
      id: v7(),
      licenseId: contract?.licenseId,
      polarOrderId: contract?.polarOrderId,
      userId: contract?.userId ?? userId,
    })
    .returning()
    .get()
  const acknowledged = await acknowledge(row)
  await notifyOwner({ origin, statement: acknowledged, tier: contract?.tier })

  return {
    acknowledged: acknowledged.acknowledgedAt !== null,
    email: row.email,
    name: row.name,
    reference: row.reference,
    submittedAt: row.createdAt,
  }
}
