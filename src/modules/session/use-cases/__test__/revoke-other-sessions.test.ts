import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TIME } from "~/src/modules/_core/constants/time"
import { session } from "~/src/modules/session/session.schema"
import type { Session } from "~/src/modules/session/session.types"
import { revokeOtherSessionsMutation } from "~/src/modules/session/use-cases/revoke-other-sessions"
import { user } from "~/src/modules/user/user.schema"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

const SOMEONE_ELSE_ID = "01900000-0000-7000-8000-0000000000b2"
const MANY_SESSIONS = 120

const { session: current, user: owner } = createAuthSessionFixture()

const sessionRow = (row: Pick<Session["insert"], "id" | "userId">): Session["insert"] => ({
  expiresAt: new Date(Date.now() + TIME.MILLISECONDS_PER_DAY),
  token: `${row.id}-token`,
  ...row,
})

const sessionIds = async (userId: string): Promise<string[]> => {
  const rows = await db.select({ id: session.id }).from(session).where(eq(session.userId, userId))

  return rows.map(({ id }) => id)
}

beforeEach(async () => {
  await db.delete(user)
  await db.insert(user).values([
    { email: owner.email, id: owner.id, name: owner.name },
    { email: "someone-else@example.test", id: SOMEONE_ELSE_ID, name: "Someone else" },
  ])
  await db
    .insert(session)
    .values([sessionRow({ id: current.id, userId: owner.id }), sessionRow({ id: "elsewhere", userId: SOMEONE_ELSE_ID })])
})

describe("revokeOtherSessions", () => {
  it("ends every other session of the caller, more than D1 takes as values in one query too, and none of another account", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    await Promise.all(
      Array.from({ length: MANY_SESSIONS }, (_, index) =>
        db.insert(session).values(sessionRow({ id: `other-${index}`, userId: owner.id })),
      ),
    )

    await expect(executeMutation({ options: revokeOtherSessionsMutation, variables: undefined })).resolves.toStrictEqual({ status: true })

    await expect(sessionIds(owner.id)).resolves.toStrictEqual([current.id])
    await expect(sessionIds(SOMEONE_ELSE_ID)).resolves.toStrictEqual(["elsewhere"])
  })

  it("returns a domain error when the caller is signed out", async () => {
    signOut()

    await expect(executeMutation({ options: revokeOtherSessionsMutation, variables: undefined })).rejects.toThrow(
      ERROR_CODES.UNAUTHORIZED.code,
    )
    await expect(sessionIds(owner.id)).resolves.toStrictEqual([current.id])
  })
})
