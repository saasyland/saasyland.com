import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation, executeQuery } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"

import {
  AUTH_TEST_PASSWORD,
  browserRequest,
  createTestAccount,
  findUser,
  postJson,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { DEFAULT_ROLE_CODE, ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { listUserSessionsQuery } from "~/src/modules/session/use-cases/list-user-sessions"
import { revokeUserSessionsMutation } from "~/src/modules/session/use-cases/revoke-user-sessions"
import { banUserMutation } from "~/src/modules/user/use-cases/ban-user"
import { createUserMutation } from "~/src/modules/user/use-cases/create-user"
import { deleteUserMutation } from "~/src/modules/user/use-cases/delete-user"
import { getUsersQuery } from "~/src/modules/user/use-cases/get-users"
import { impersonateUserMutation } from "~/src/modules/user/use-cases/impersonate-user"
import { setUserPasswordMutation } from "~/src/modules/user/use-cases/set-user-password"
import { setUserRoleMutation } from "~/src/modules/user/use-cases/set-user-role"
import { unbanUserMutation } from "~/src/modules/user/use-cases/unban-user"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const NEW_PASSWORD = "EditorChosenSecret1!"

const adminPath = (path: string): string => `${ROUTES.API.AUTH.BASE}${path}`

const signedInEditor = async () => {
  const editor = await signUpAndVerify()
  await db.update(user).set({ role: ROLE_CODES.EDITOR, twoFactorEnabled: true }).where(eq(user.id, editor.userId))
  vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn`, { headers: editor.headers }))
  return { ...editor, cookie: editor.headers.get("cookie") ?? "" }
}

describe("an editor in the admin console", () => {
  it("is refused every user-management endpoint of Better Auth, and the target account stays as it was", async () => {
    const target = await signUpAndVerify()
    const { cookie } = await signedInEditor()
    const { email, name } = createTestAccount()
    const writes = [
      { body: { role: ROLE_CODES.ADMIN, userId: target.userId }, path: ROUTES.API.AUTH.ADMIN_SET_ROLE },
      { body: { userId: target.userId }, path: ROUTES.API.AUTH.ADMIN_BAN_USER },
      { body: { userId: target.userId }, path: ROUTES.API.AUTH.ADMIN_UNBAN_USER },
      { body: { userId: target.userId }, path: ROUTES.API.AUTH.ADMIN_REMOVE_USER },
      { body: { email, name, password: AUTH_TEST_PASSWORD }, path: ROUTES.API.AUTH.ADMIN_CREATE_USER },
      { body: { data: { name: "Renamed" }, userId: target.userId }, path: ROUTES.API.AUTH.ADMIN_UPDATE_USER },
      { body: { newPassword: NEW_PASSWORD, userId: target.userId }, path: ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD },
      { body: { userId: target.userId }, path: ROUTES.API.AUTH.ADMIN_IMPERSONATE_USER },
      { body: { userId: target.userId }, path: ROUTES.API.AUTH.ADMIN_LIST_USER_SESSIONS },
      { body: { userId: target.userId }, path: ROUTES.API.AUTH.ADMIN_REVOKE_USER_SESSIONS },
    ]

    for (const { body, path } of writes) {
      const response = await auth.handler(postJson(adminPath(path), body, { cookie }))
      expect(response.status, path).toBe(HTTP_STATUS.FORBIDDEN)
    }
    const listed = await auth.handler(browserRequest(adminPath(ROUTES.API.AUTH.ADMIN_LIST_USERS), { headers: new Headers({ cookie }) }))
    expect(listed.status).toBe(HTTP_STATUS.FORBIDDEN)

    await expect(findUser(target.account.email)).resolves.toMatchObject({
      banned: false,
      name: target.account.name,
      role: DEFAULT_ROLE_CODE,
    })
    await expect(auth.api.getSession({ headers: target.headers })).resolves.toMatchObject({ user: { id: target.userId } })
    await expect(db.$count(user, eq(user.email, email))).resolves.toBe(0)
  })

  it("is refused every user-management server function by its own permission check", async () => {
    const target = await signUpAndVerify()
    await signedInEditor()
    const { email, name } = createTestAccount()
    const refused = { code: ERROR_CODES.FORBIDDEN }

    await expect(executeQuery(getUsersQuery)).rejects.toMatchObject(refused)
    await expect(executeQuery(listUserSessionsQuery({ userId: target.userId }))).rejects.toMatchObject(refused)
    await expect(
      executeMutation(createUserMutation, { email, name, password: AUTH_TEST_PASSWORD, role: ROLE_CODES.CUSTOMER }),
    ).rejects.toMatchObject(refused)
    await expect(executeMutation(setUserRoleMutation, { role: ROLE_CODES.ADMIN, userId: target.userId })).rejects.toMatchObject(refused)
    await expect(executeMutation(banUserMutation, { userId: target.userId })).rejects.toMatchObject(refused)
    await expect(executeMutation(unbanUserMutation, { userId: target.userId })).rejects.toMatchObject(refused)
    await expect(executeMutation(setUserPasswordMutation, { newPassword: NEW_PASSWORD, userId: target.userId })).rejects.toMatchObject(
      refused,
    )
    await expect(executeMutation(revokeUserSessionsMutation, { userId: target.userId })).rejects.toMatchObject(refused)
    await expect(executeMutation(impersonateUserMutation, { userId: target.userId })).rejects.toMatchObject(refused)
    await expect(executeMutation(deleteUserMutation, { userId: target.userId })).rejects.toMatchObject(refused)

    await expect(findUser(target.account.email)).resolves.toMatchObject({ banned: false, role: DEFAULT_ROLE_CODE })
  })
})
