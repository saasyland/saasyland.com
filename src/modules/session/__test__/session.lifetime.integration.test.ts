import { eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { TIME } from "~/src/modules/_core/constants/time"
import { SESSION } from "~/src/modules/session/session.constants"
import { session } from "~/src/modules/session/session.schema"

import { present } from "~/src/lib/testing/lib/present"

const ABSOLUTE_MS = SESSION.LIFETIME.ABSOLUTE_SECONDS * TIME.MILLISECONDS_PER_SECOND
const IDLE_MS = SESSION.LIFETIME.IDLE_SECONDS * TIME.MILLISECONDS_PER_SECOND

const storedSession = async (userId: string) => {
  const [row] = await db
    .select({ createdAt: session.createdAt, expiresAt: session.expiresAt })
    .from(session)
    .where(eq(session.userId, userId))

  return row
}

const readSession = (headers: Headers) => auth.api.getSession({ headers, query: { disableCookieCache: true } })

const signedInSince = async (createdAgoMs: number) => {
  const signedIn = await signUpAndVerify()
  const now = Date.now()
  await db
    .update(session)
    .set({ createdAt: new Date(now - createdAgoMs), expiresAt: new Date(now + TIME.MILLISECONDS_PER_DAY) })
    .where(eq(session.userId, signedIn.userId))

  return signedIn
}

describe("session lifetime", () => {
  it("gives a new session the inactivity lifetime", async () => {
    const { userId } = await signUpAndVerify()

    const row = present(await storedSession(userId))

    expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBeCloseTo(IDLE_MS, -3)
  })

  it("extends a session in use no further than its absolute lifetime", async () => {
    const { headers, userId } = await signedInSince(ABSOLUTE_MS - TIME.MILLISECONDS_PER_DAY)

    await expect(readSession(headers)).resolves.toMatchObject({ user: { id: userId } })

    const row = present(await storedSession(userId))

    expect(row.expiresAt.getTime()).toBe(row.createdAt.getTime() + ABSOLUTE_MS)
  })

  it("ends a session past its absolute lifetime at its next refresh, however recently it was used", async () => {
    const { headers, userId } = await signedInSince(ABSOLUTE_MS + TIME.MILLISECONDS_PER_DAY)

    await readSession(headers)

    await expect(readSession(headers)).resolves.toBeNull()
    await expect(storedSession(userId)).resolves.toBeUndefined()
  })
})
