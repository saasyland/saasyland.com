import { getRequest } from "@tanstack/react-start/server"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TIME } from "~/src/modules/_core/constants/time"
import { session } from "~/src/modules/session/session.schema"
import { revokeUserSessionMutation } from "~/src/modules/session/use-cases/revoke-user-session"
import { user } from "~/src/modules/user/user.schema"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const ADMIN_USER_ID = "01900000-0000-7000-8000-000000000001"
const TARGET_USER_ID = "01900000-0000-7000-8000-000000000002"
const EXPIRES_AT = new Date(Date.now() + TIME.MILLISECONDS_PER_DAY)

beforeEach(async () => {
  await db.delete(user)
  await db.insert(user).values([
    { email: "revoke-admin@example.test", id: ADMIN_USER_ID, name: "Admin", role: AUTH.ROLE.ADMIN },
    { email: "revoke-target@example.test", id: TARGET_USER_ID, name: "Target" },
  ])
  await db.insert(session).values({ expiresAt: EXPIRES_AT, id: "target-session", token: "target-token", userId: TARGET_USER_ID })
  signInAs({ id: ADMIN_USER_ID, role: AUTH.ROLE.ADMIN })
})

describe("revokeUserSession", () => {
  it("revokes another user's session by id, resolving its token on the server", async () => {
    const revokeUserSession = vi.spyOn(auth.api, "revokeUserSession").mockResolvedValue({ success: true })

    await expect(
      executeMutation({ options: revokeUserSessionMutation, variables: { sessionId: "target-session" } }),
    ).resolves.toStrictEqual({ success: true })
    expect(revokeUserSession).toHaveBeenCalledExactlyOnceWith({ body: { sessionToken: "target-token" }, headers: getRequest().headers })
  })

  it("treats a session that no longer exists as already revoked", async () => {
    const revokeUserSession = vi.spyOn(auth.api, "revokeUserSession")

    await expect(
      executeMutation({ options: revokeUserSessionMutation, variables: { sessionId: "missing-session" } }),
    ).resolves.toStrictEqual({ success: true })
    expect(revokeUserSession).not.toHaveBeenCalled()
  })

  it("rejects an empty session id", async () => {
    await expect(executeMutation({ options: revokeUserSessionMutation, variables: { sessionId: "" } })).rejects.toMatchObject({
      code: ERROR_CODES.VALIDATION_ERROR.code,
    })
  })

  it("returns a domain error when the caller may not revoke sessions", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ id: TARGET_USER_ID, role: AUTH.ROLE.CUSTOMER }))
    const revokeUserSession = vi.spyOn(auth.api, "revokeUserSession")

    await expect(executeMutation({ options: revokeUserSessionMutation, variables: { sessionId: "target-session" } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
    expect(revokeUserSession).not.toHaveBeenCalled()
  })
})
