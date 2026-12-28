import "@tanstack/react-start/server-only"

import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { withinRecipientRateLimit } from "~/src/modules/rate-limit/rate-limit.server"
import { sendWithdrawalAcknowledgement } from "~/src/modules/withdrawal/use-cases/send-withdrawal-acknowledgement"
import { sendWithdrawalNotification } from "~/src/modules/withdrawal/use-cases/send-withdrawal-notification"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"
import { withdrawal } from "~/src/modules/withdrawal/withdrawal.schema"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

const acknowledge = async (statement: Withdrawal["select"]): Promise<Withdrawal["select"]> => {
  if (!(await withinRecipientRateLimit({ kind: WITHDRAWAL.EMAIL_PURPOSE.WITHDRAWAL_ACKNOWLEDGEMENT, recipient: statement.email }))) {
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

const notifyOwner = async (notification: Withdrawal["notification"]): Promise<void> => {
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

export const recordWithdrawal = async ({
  contract,
  origin,
  userId,
  ...statement
}: Pick<Withdrawal["insert"], "channel" | "email" | "locale" | "name" | "reference" | "userId"> & {
  readonly contract: Withdrawal["matchedContract"] | undefined
  readonly origin: string
}) => {
  const row = await db
    .insert(withdrawal)
    .values({
      ...statement,
      eligibility: contract?.eligibility ?? WITHDRAWAL.ELIGIBILITY.UNMATCHED,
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
