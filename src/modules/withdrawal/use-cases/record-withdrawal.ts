import "@tanstack/react-start/server-only"

import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"
import { sendWithdrawalAcknowledgement } from "~/src/modules/withdrawal/use-cases/send-withdrawal-acknowledgement"
import { type WithdrawalNotification, sendWithdrawalNotification } from "~/src/modules/withdrawal/use-cases/send-withdrawal-notification"
import { WITHDRAWAL_ELIGIBILITY, WITHDRAWAL_EMAIL_PURPOSE, type WithdrawalChannel } from "~/src/modules/withdrawal/withdrawal.constants"
import type { MatchedContract } from "~/src/modules/withdrawal/withdrawal.contracts"
import { withdrawal } from "~/src/modules/withdrawal/withdrawal.schema"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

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
    return statement
  }

  const sent = await attemptAsync(() => sendWithdrawalAcknowledgement(statement))

  if (sent.ok) {
    const acknowledgedAt = new Date()
    await db.update(withdrawal).set({ acknowledgedAt }).where(eq(withdrawal.id, statement.id))

    return { ...statement, acknowledgedAt }
  }

  logger.error({ details: { withdrawalId: statement.id }, error: sent.error, event: LOG_EVENT.WITHDRAWAL.ACKNOWLEDGEMENT })

  return statement
}

const notifyOwner = async (notification: WithdrawalNotification): Promise<void> => {
  const sent = await attemptAsync(() => sendWithdrawalNotification(notification))

  if (sent.ok) {
    return
  }

  logger.error({
    details: { withdrawalId: notification.statement.id },
    error: sent.error,
    event: LOG_EVENT.WITHDRAWAL.NOTIFICATION,
  })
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
  await notifyOwner({ contract, origin, statement: acknowledged })

  return {
    acknowledged: Boolean(acknowledged.acknowledgedAt),
    email: row.email,
    name: row.name,
    reference: row.reference,
    submittedAt: row.createdAt,
  }
}
