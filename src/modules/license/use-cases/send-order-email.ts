import "@tanstack/react-start/server-only"

import { and, eq, isNull, lte, or, sql } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { type RenderedEmail, sendRenderedEmail } from "~/src/integrations/resend/resend.utils"

import { LICENSE_ORDER_EMAIL_LEASE_SECONDS, type LicenseOrderEmailPurpose } from "~/src/modules/license/license.constants"
import { licenseOrderEmail } from "~/src/modules/license/license.schema"

import { MILLISECONDS_PER_SECOND } from "~/src/lib/duration"

interface OrderEmail {
  readonly polarOrderId: string
  readonly purpose: LicenseOrderEmailPurpose
}

const leaseUntil = (now: Date): Date => new Date(now.getTime() + LICENSE_ORDER_EMAIL_LEASE_SECONDS * MILLISECONDS_PER_SECOND)

const recordOf = ({ polarOrderId, purpose }: OrderEmail) =>
  and(eq(licenseOrderEmail.polarOrderId, polarOrderId), eq(licenseOrderEmail.purpose, purpose))

const claim = async (email: OrderEmail, now: Date) => {
  const isUnsent = isNull(licenseOrderEmail.sentAt)
  const isUnleased = or(isNull(licenseOrderEmail.leaseExpiresAt), lte(licenseOrderEmail.leaseExpiresAt, now))
  const isFree = and(recordOf(email), isUnsent, isUnleased)
  const record = db.insert(licenseOrderEmail).values(email).onConflictDoNothing()
  const lease = db
    .update(licenseOrderEmail)
    .set({ leaseExpiresAt: leaseUntil(now) })
    .where(isFree)
    .returning({ message: licenseOrderEmail.message })
  const [, claims] = await db.batch([record, lease])

  return claims
}

const confirmSent = async (email: OrderEmail): Promise<void> => {
  const [record] = await db.select({ sentAt: licenseOrderEmail.sentAt }).from(licenseOrderEmail).where(recordOf(email)).limit(1)

  if (!record?.sentAt) {
    throw new Error(`[license] another delivery is sending the ${email.purpose} email of order ${email.polarOrderId}`)
  }
}

const storeMessage = async (email: OrderEmail, message: RenderedEmail): Promise<RenderedEmail> => {
  await db.update(licenseOrderEmail).set({ message }).where(recordOf(email))

  return message
}

const releaseLease = (email: OrderEmail) =>
  db
    .update(licenseOrderEmail)
    .set({ leaseExpiresAt: sql`null` })
    .where(recordOf(email))

export const sendOrderEmail = async (email: OrderEmail, compose: () => Promise<RenderedEmail>): Promise<void> => {
  const [claimed] = await claim(email, new Date())

  if (!claimed) {
    await confirmSent(email)
    return
  }

  try {
    const message = claimed.message ?? (await storeMessage(email, await compose()))
    await sendRenderedEmail(message, { purpose: email.purpose, token: email.polarOrderId })
  } catch (error) {
    await releaseLease(email)
    throw error
  }

  await db
    .update(licenseOrderEmail)
    .set({ leaseExpiresAt: sql`null`, message: sql`null`, sentAt: new Date() })
    .where(recordOf(email))
}
