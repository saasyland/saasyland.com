import { getRequest } from "@tanstack/react-start/server"
import { ADMIN_ERROR_CODES } from "better-auth/client/plugins"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"

import { postJson, promoteToAdmin, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { STAFF_PERMISSION, hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH_ERRORS } from "~/src/integrations/better-auth/auth.errors"
import { ROLE_CODES, ROLE_VALUES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { impersonateUserMutation } from "~/src/modules/user/use-cases/impersonate-user"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const IMPERSONATE_USER = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_IMPERSONATE_USER}`
const STAFF_ROLES = ROLE_VALUES.filter((role) => hasPermission({ permission: STAFF_PERMISSION, role }))

const signedInAdmin = async () => {
  const admin = await signUpAndVerify()
  await promoteToAdmin({ userId: admin.userId })
  vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn`, { headers: admin.headers }))

  return { ...admin, cookie: admin.headers.get("cookie") ?? "" }
}

describe("impersonating staff", () => {
  it("counts every role that opens the console as staff", () => {
    expect(STAFF_ROLES).toStrictEqual([ROLE_CODES.ADMIN, ROLE_CODES.EDITOR])
  })

  it.each(STAFF_ROLES)(
    "refuses a target with the %s role through the impersonateUser server function and straight to Better Auth, and opens no session",
    async (role) => {
      const target = await signUpAndVerify()
      await db.update(user).set({ role, twoFactorEnabled: true }).where(eq(user.id, target.userId))
      const admin = await signedInAdmin()

      await expect(executeMutation({ options: impersonateUserMutation, variables: { userId: target.userId } })).rejects.toThrow(
        AUTH_ERRORS.YOU_CANNOT_IMPERSONATE_ADMINS,
      )
      const response = await auth.handler(
        postJson({ body: { userId: target.userId }, browser: { cookie: admin.cookie }, pathname: IMPERSONATE_USER }),
      )

      expect(response.status).toBe(HTTP_STATUS.FORBIDDEN)
      await expect(response.json()).resolves.toMatchObject({ code: ADMIN_ERROR_CODES.YOU_CANNOT_IMPERSONATE_ADMINS.code })
      await expect(auth.api.listUserSessions({ body: { userId: target.userId }, headers: admin.headers })).resolves.toMatchObject({
        sessions: [{ impersonatedBy: null }],
      })
    },
  )

  it("still opens a session for a customer, marked with the admin who asked", async () => {
    const target = await signUpAndVerify()
    const admin = await signedInAdmin()

    await executeMutation({ options: impersonateUserMutation, variables: { userId: target.userId } })

    const { sessions } = await auth.api.listUserSessions({ body: { userId: target.userId }, headers: admin.headers })
    expect(sessions).toHaveLength(2)
    expect(sessions).toContainEqual(expect.objectContaining({ impersonatedBy: admin.userId, userId: target.userId }))
  })
})
