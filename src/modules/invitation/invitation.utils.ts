import { type SQL, and, eq, gt, isNull } from "drizzle-orm"

import { TIME } from "~/src/modules/_core/constants/time"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import { invitation } from "~/src/modules/invitation/invitation.schema"
import type { Invitation } from "~/src/modules/invitation/invitation.types"

import { randomHex, sha256Hex } from "~/src/lib/crypto/hex"

export const invitationStatus = ({
  acceptedAt,
  expiresAt,
  now,
  revokedAt,
}: Pick<Invitation["select"], "acceptedAt" | "expiresAt" | "revokedAt"> & { readonly now: Date }): Invitation["status"] => {
  if (acceptedAt) {
    return INVITATION.STATUS.ACCEPTED
  }

  if (revokedAt) {
    return INVITATION.STATUS.REVOKED
  }

  if (expiresAt <= now) {
    return INVITATION.STATUS.EXPIRED
  }

  return INVITATION.STATUS.PENDING
}

export const invitationExpiry = (sentAt: Date): Date => new Date(sentAt.getTime() + INVITATION.LIFETIME_DAYS * TIME.MILLISECONDS_PER_DAY)

export const issueInvitationToken = async (): Promise<{ readonly token: string; readonly tokenHash: string }> => {
  const token = randomHex(INVITATION.TOKEN_LENGTH)

  return { token, tokenHash: await sha256Hex(token) }
}

export const unansweredInvitation = and(isNull(invitation.acceptedAt), isNull(invitation.revokedAt))

export const openInvitation = ({ now, tokenHash }: { readonly now: Date; readonly tokenHash: string }): SQL | undefined =>
  and(eq(invitation.tokenHash, tokenHash), unansweredInvitation, gt(invitation.expiresAt, now))
