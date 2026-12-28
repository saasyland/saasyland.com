import { env } from "cloudflare:workers"

import { hashPassword } from "better-auth/crypto"
import { eq, inArray } from "drizzle-orm"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { account } from "~/src/modules/account/account.schema"
import { session } from "~/src/modules/session/session.schema"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { user } from "~/src/modules/user/user.schema"

import { TEST_PASSWORD } from "~/e2e/data/accounts"
import { DEMO_ADMIN, DEMO_LEARNER, DEMO_PEOPLE, daysBefore, demoId } from "~/e2e/data/demo"
import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import type { E2e } from "~/e2e/e2e.types"

export const seedDemoPeople: E2e["demoSeed"] = async (now) => {
  await Promise.all(
    Object.values(DEMO_PEOPLE).map(async ({ daysAgo, email, emailVerified, id, name, role }) => {
      const createdAt = daysBefore({ days: daysAgo, now })

      await db
        .insert(user)
        .values({ createdAt, email, emailVerified, id, name, role, updatedAt: createdAt })
        .onConflictDoUpdate({ set: { createdAt, emailVerified, name, role, updatedAt: createdAt }, target: user.id })
    }),
  )

  return `Demo people created over the last ${DEMO_ADMIN.daysAgo} days: ${Object.keys(DEMO_PEOPLE).length}`
}

export const seedDemoAccounts: E2e["demoSeed"] = async () => {
  const password = await hashPassword(TEST_PASSWORD)
  const { backupCodes, secret } = await encryptedTestTwoFactor(env.AUTH_SECRET)
  const accounts = [DEMO_ADMIN, DEMO_LEARNER]
  const accountIds = accounts.map(({ id }) => id)

  await db.batch([
    db.delete(session).where(inArray(session.userId, accountIds)),
    ...accounts.map(({ id }) =>
      db
        .insert(account)
        .values({ accountId: id, id: demoId(`credential:${id}`), password, providerId: AUTH.PROVIDER.CREDENTIAL, userId: id })
        .onConflictDoUpdate({ set: { password }, target: account.id }),
    ),
    db
      .insert(twoFactor)
      .values({ backupCodes, id: demoId(`two-factor:${DEMO_ADMIN.id}`), secret, userId: DEMO_ADMIN.id, verified: true })
      .onConflictDoUpdate({
        set: { backupCodes, failedVerificationCount: 0, lockedUntil: null, secret, verified: true },
        target: twoFactor.userId,
      }),
    db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, DEMO_ADMIN.id)),
  ])

  return `Demo sign-ins: ${DEMO_ADMIN.email} with two-factor authentication and ${DEMO_LEARNER.email}, both with the test password`
}
