import { getRequest } from "@tanstack/react-start/server"
import { eq } from "drizzle-orm"
import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"

import { findUser, postJson, promoteToAdmin, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { DEFAULT_ROLE_CODE, ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { AUTH_ERRORS, OWN_ROLE_CHANGE } from "~/src/integrations/better-auth/auth.errors"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { setUserRoleMutation } from "~/src/modules/user/use-cases/set-user-role"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const SET_ROLE = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_SET_ROLE}`
const UPDATE_USER = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_UPDATE_USER}`

const signedInAdmin = async () => {
  const admin = await signUpAndVerify()
  await promoteToAdmin({ userId: admin.userId })

  return { ...admin, cookie: admin.headers.get("cookie") ?? "" }
}

const ownRoleChanges = (userId: string) => [
  { body: { role: ROLE_CODES.CUSTOMER, userId }, path: SET_ROLE },
  { body: { data: { role: ROLE_CODES.EDITOR }, userId }, path: UPDATE_USER },
]

const UNKNOWN_ROLE = "owner"
const SEVERAL_ROLES = [ROLE_CODES.ADMIN, ROLE_CODES.CUSTOMER]

const admins = async (): Promise<string[]> => {
  const rows = await db.select({ id: user.id }).from(user).where(eq(user.role, ROLE_CODES.ADMIN))

  return rows.map(({ id }) => id)
}

describe("an admin's own role", () => {
  it("refuses a change to the caller's own role sent straight to set-role or update-user, and keeps the role", async () => {
    const admin = await signedInAdmin()

    for (const { body, path } of ownRoleChanges(admin.userId)) {
      const response = await auth.handler(postJson({ body, browser: { cookie: admin.cookie }, pathname: path }))

      expect(response.status, path).toBe(HTTP_STATUS.BAD_REQUEST)
      await expect(response.json()).resolves.toMatchObject({ code: OWN_ROLE_CHANGE.code })
    }

    await expect(findUser(admin.account.email)).resolves.toMatchObject({ role: ROLE_CODES.ADMIN })
  })

  it("refuses it through the setUserRole server function as well", async () => {
    const admin = await signedInAdmin()
    vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn`, { headers: admin.headers }))

    await expect(
      executeMutation({ options: setUserRoleMutation, variables: { role: ROLE_CODES.CUSTOMER, userId: admin.userId } }),
    ).rejects.toMatchObject({
      code: ERROR_CODES.AUTH_API_ERROR,
      message: AUTH_ERRORS[OWN_ROLE_CHANGE.code],
    })
    await expect(findUser(admin.account.email)).resolves.toMatchObject({ role: ROLE_CODES.ADMIN })
  })

  it("keeps the last admin, who is the only account that could demote them", async () => {
    await db.update(user).set({ role: DEFAULT_ROLE_CODE }).where(eq(user.role, ROLE_CODES.ADMIN))
    const admin = await signedInAdmin()

    for (const { body, path } of ownRoleChanges(admin.userId)) {
      const response = await auth.handler(postJson({ body, browser: { cookie: admin.cookie }, pathname: path }))

      expect(response.status, path).toBe(HTTP_STATUS.BAD_REQUEST)
    }

    await expect(admins()).resolves.toStrictEqual([admin.userId])
  })

  it("lets an admin change another admin's role and rename themselves", async () => {
    const admin = await signedInAdmin()
    const other = await signedInAdmin()

    const demoted = await auth.handler(
      postJson({ body: { role: ROLE_CODES.EDITOR, userId: other.userId }, browser: { cookie: admin.cookie }, pathname: SET_ROLE }),
    )
    const renamed = await auth.handler(
      postJson({
        body: { data: { name: "Renamed Admin" }, userId: admin.userId },
        browser: { cookie: admin.cookie },
        pathname: UPDATE_USER,
      }),
    )

    expect([demoted.status, renamed.status]).toStrictEqual([HTTP_STATUS.OK, HTTP_STATUS.OK])
    await expect(findUser(other.account.email)).resolves.toMatchObject({ role: ROLE_CODES.EDITOR })
    await expect(findUser(admin.account.email)).resolves.toMatchObject({ name: "Renamed Admin", role: ROLE_CODES.ADMIN })
  })

  it("leaves a signed-out request to Better Auth, which refuses it", async () => {
    const target = await signUpAndVerify()

    const response = await auth.handler(postJson({ body: { role: ROLE_CODES.ADMIN, userId: target.userId }, pathname: SET_ROLE }))

    expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED)
    await expect(findUser(target.account.email)).resolves.toMatchObject({ role: DEFAULT_ROLE_CODE })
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

    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ code: "VALIDATION_ERROR" })
    await expect(findUser(target.account.email)).resolves.toMatchObject({ role: DEFAULT_ROLE_CODE })
  })
})
