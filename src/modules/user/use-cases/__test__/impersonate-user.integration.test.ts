import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"

import { postJson, signUpAndVerify, signedInAdmin } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { impersonateUserMutation } from "~/src/modules/user/use-cases/impersonate-user"
import { user } from "~/src/modules/user/user.schema"

import { executeMutation } from "~/src/lib/testing/lib/query"

import { ROUTES } from "~/src/routes"

const IMPERSONATE_USER = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_IMPERSONATE_USER}`
const STAFF_ROLES = AUTH.ROLES.filter((role) => hasPermission({ permission: { admin: ["access"] }, role }))

describe("impersonating staff", () => {
  it("counts every role that opens the console as staff", () => {
    expect(STAFF_ROLES).toStrictEqual([AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR])
  })

  it.each(STAFF_ROLES)(
    "refuses a target with the %s role through the impersonateUser server function and straight to Better Auth, and opens no session",
    async (role) => {
      const target = await signUpAndVerify()
      await db.update(user).set({ role, twoFactorEnabled: true }).where(eq(user.id, target.userId))
      const admin = await signedInAdmin()
      vi.mocked(getRequest).mockReturnValue(new Request(`${TESTING.APP_URL}/_serverFn`, { headers: admin.headers }))

      await expect(executeMutation({ options: impersonateUserMutation, variables: { userId: target.userId } })).rejects.toThrow(
        ERROR_CODES.YOU_CANNOT_IMPERSONATE_ADMINS.code,
      )

      const response = await auth.handler(
        postJson({ body: { userId: target.userId }, browser: { cookie: admin.cookie }, pathname: IMPERSONATE_USER }),
      )

      expect(response.status).toBe(HTTP.STATUS.FORBIDDEN)
      await expect(response.json()).resolves.toMatchObject({ code: ERROR_CODES.YOU_CANNOT_IMPERSONATE_ADMINS.code })
      await expect(auth.api.listUserSessions({ body: { userId: target.userId }, headers: admin.headers })).resolves.toMatchObject({
        sessions: [{ impersonatedBy: null }],
      })
    },
  )

  it("still opens a session for a customer, marked with the admin who asked", async () => {
    const target = await signUpAndVerify()
    const admin = await signedInAdmin()
    vi.mocked(getRequest).mockReturnValue(new Request(`${TESTING.APP_URL}/_serverFn`, { headers: admin.headers }))

    await executeMutation({ options: impersonateUserMutation, variables: { userId: target.userId } })

    const { sessions } = await auth.api.listUserSessions({ body: { userId: target.userId }, headers: admin.headers })

    expect(sessions).toHaveLength(2)
    expect(sessions).toContainEqual(expect.objectContaining({ impersonatedBy: admin.userId, userId: target.userId }))
  })
})
