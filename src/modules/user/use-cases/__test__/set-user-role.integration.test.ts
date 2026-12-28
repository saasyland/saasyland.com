import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"

import { findUser, postJson, promoteToAdmin, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { setUserRoleMutation } from "~/src/modules/user/use-cases/set-user-role"
import { user } from "~/src/modules/user/user.schema"

import { executeMutation } from "~/src/lib/testing/lib/query"

import { ROUTES } from "~/src/routes"

const SET_ROLE = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_SET_ROLE}`
const UPDATE_USER = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_UPDATE_USER}`

const signedInAdmin = async () => {
  const admin = await signUpAndVerify()
  await promoteToAdmin({ userId: admin.userId })

  return { ...admin, cookie: admin.headers.get("cookie") ?? "" }
}

const ownRoleChanges = (userId: string) => [
  { body: { role: AUTH.ROLE.CUSTOMER, userId }, path: SET_ROLE },
  { body: { data: { role: AUTH.ROLE.EDITOR }, userId }, path: UPDATE_USER },
]

const UNKNOWN_ROLE = "owner"
const SEVERAL_ROLES = [AUTH.ROLE.ADMIN, AUTH.ROLE.CUSTOMER]

const admins = async (): Promise<string[]> => {
  const rows = await db.select({ id: user.id }).from(user).where(eq(user.role, AUTH.ROLE.ADMIN))

  return rows.map(({ id }) => id)
}

describe("an admin's own role", () => {
  it("refuses a change to the caller's own role sent straight to set-role or update-user, and keeps the role", async () => {
    const admin = await signedInAdmin()

    await Array.fromAsync(ownRoleChanges(admin.userId), async ({ body, path }) => {
      const response = await auth.handler(postJson({ body, browser: { cookie: admin.cookie }, pathname: path }))

      expect(response.status, path).toBe(HTTP.STATUS.BAD_REQUEST)
      await expect(response.json()).resolves.toMatchObject({ code: AUTH.OWN_ROLE_CHANGE.code })
    })

    await expect(findUser(admin.account.email)).resolves.toMatchObject({ role: AUTH.ROLE.ADMIN })
  })

  it("refuses it through the setUserRole server function as well", async () => {
    const admin = await signedInAdmin()
    vi.mocked(getRequest).mockReturnValue(new Request(`${TESTING.APP_URL}/_serverFn`, { headers: admin.headers }))

    await expect(
      executeMutation({ options: setUserRoleMutation, variables: { role: AUTH.ROLE.CUSTOMER, userId: admin.userId } }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.AUTH_API_ERROR,
      message: AUTH.ERRORS[AUTH.OWN_ROLE_CHANGE.code],
    })
    await expect(findUser(admin.account.email)).resolves.toMatchObject({ role: AUTH.ROLE.ADMIN })
  })

  it("keeps the last admin, who is the only account that could demote them", async () => {
    await db.update(user).set({ role: AUTH.DEFAULT_ROLE }).where(eq(user.role, AUTH.ROLE.ADMIN))
    const admin = await signedInAdmin()

    await Array.fromAsync(ownRoleChanges(admin.userId), async ({ body, path }) => {
      const response = await auth.handler(postJson({ body, browser: { cookie: admin.cookie }, pathname: path }))

      expect(response.status, path).toBe(HTTP.STATUS.BAD_REQUEST)
    })

    await expect(admins()).resolves.toStrictEqual([admin.userId])
  })

  it("lets an admin change another admin's role and rename themselves", async () => {
    const admin = await signedInAdmin()
    const other = await signedInAdmin()

    const demoted = await auth.handler(
      postJson({ body: { role: AUTH.ROLE.EDITOR, userId: other.userId }, browser: { cookie: admin.cookie }, pathname: SET_ROLE }),
    )
    const renamed = await auth.handler(
      postJson({
        body: { data: { name: "Renamed Admin" }, userId: admin.userId },
        browser: { cookie: admin.cookie },
        pathname: UPDATE_USER,
      }),
    )

    expect([demoted.status, renamed.status]).toStrictEqual([HTTP.STATUS.OK, HTTP.STATUS.OK])
    await expect(findUser(other.account.email)).resolves.toMatchObject({ role: AUTH.ROLE.EDITOR })
    await expect(findUser(admin.account.email)).resolves.toMatchObject({ name: "Renamed Admin", role: AUTH.ROLE.ADMIN })
  })

  it("leaves a signed-out request to Better Auth, which refuses it", async () => {
    const target = await signUpAndVerify()

    const response = await auth.handler(postJson({ body: { role: AUTH.ROLE.ADMIN, userId: target.userId }, pathname: SET_ROLE }))

    expect(response.status).toBe(HTTP.STATUS.UNAUTHORIZED)
    await expect(findUser(target.account.email)).resolves.toMatchObject({ role: AUTH.DEFAULT_ROLE })
  })
})

describe("the role an admin sets", () => {
  it.each([
    { body: { role: UNKNOWN_ROLE }, path: SET_ROLE },
    { body: { role: SEVERAL_ROLES }, path: SET_ROLE },
    { body: { data: { role: UNKNOWN_ROLE } }, path: UPDATE_USER },
    { body: { data: { role: SEVERAL_ROLES } }, path: UPDATE_USER },
  ])("is one of the site's roles on $path, which refuses $body", async ({ body, path }) => {
    const admin = await signedInAdmin()
    const target = await signUpAndVerify()

    const response = await auth.handler(
      postJson({ body: { ...body, userId: target.userId }, browser: { cookie: admin.cookie }, pathname: path }),
    )

    expect(response.status).toBe(HTTP.STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ code: "VALIDATION_ERROR" })
    await expect(findUser(target.account.email)).resolves.toMatchObject({ role: AUTH.DEFAULT_ROLE })
  })
})
