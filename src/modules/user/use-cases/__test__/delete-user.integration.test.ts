import { getRequest } from "@tanstack/react-start/server"
import { ADMIN_ERROR_CODES } from "better-auth/client/plugins"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"
import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"

import { postJson, promoteToAdmin, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH_ERRORS } from "~/src/integrations/better-auth/auth.errors"
import { DEFAULT_ROLE_CODE, ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LICENSE_STATUS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { deleteUserMutation } from "~/src/modules/user/use-cases/delete-user"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const REMOVE_USER = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_REMOVE_USER}`

const signedInAdmin = async () => {
  const admin = await signUpAndVerify()
  await promoteToAdmin(admin.userId)
  vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn`, { headers: admin.headers }))
  return { ...admin, cookie: admin.headers.get("cookie") ?? "" }
}

const accountOf = async (userId: string) => {
  const [row] = await db.select({ id: user.id, role: user.role }).from(user).where(eq(user.id, userId))
  return row
}

const admins = async (): Promise<string[]> => {
  const rows = await db.select({ id: user.id }).from(user).where(eq(user.role, ROLE_CODES.ADMIN))
  return rows.map(({ id }) => id)
}

describe("an admin deleting an account", () => {
  it("refuses the caller's own account, through the deleteUser server function or straight to Better Auth, and keeps it", async () => {
    const admin = await signedInAdmin()

    await expect(executeMutation(deleteUserMutation, { userId: admin.userId })).rejects.toThrow(AUTH_ERRORS.YOU_CANNOT_REMOVE_YOURSELF)
    const response = await auth.handler(postJson(REMOVE_USER, { userId: admin.userId }, { cookie: admin.cookie }))

    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ code: ADMIN_ERROR_CODES.YOU_CANNOT_REMOVE_YOURSELF.code })
    await expect(accountOf(admin.userId)).resolves.toStrictEqual({ id: admin.userId, role: ROLE_CODES.ADMIN })
  })

  it("keeps the last admin, who is the only account that could delete them", async () => {
    await db.update(user).set({ role: DEFAULT_ROLE_CODE }).where(eq(user.role, ROLE_CODES.ADMIN))
    const admin = await signedInAdmin()

    await expect(executeMutation(deleteUserMutation, { userId: admin.userId })).rejects.toThrow(AUTH_ERRORS.YOU_CANNOT_REMOVE_YOURSELF)

    await expect(admins()).resolves.toStrictEqual([admin.userId])
  })

  it("deletes another admin, and the caller stays an admin", async () => {
    const other = await signedInAdmin()
    const admin = await signedInAdmin()

    await expect(executeMutation(deleteUserMutation, { userId: other.userId })).resolves.toStrictEqual({ success: true })

    await expect(accountOf(other.userId)).resolves.toBeUndefined()
    await expect(accountOf(admin.userId)).resolves.toStrictEqual({ id: admin.userId, role: ROLE_CODES.ADMIN })
  })

  it("keeps an active licence with its key and no account, and revokes it so the key stops working", async () => {
    const buyer = await signUpAndVerify()
    const licenseId = v7()
    await db.insert(license).values({
      id: licenseId,
      key: `KEY-${licenseId}`,
      polarCustomerId: `customer-${licenseId}`,
      polarOrderId: `order-${licenseId}`,
      status: LICENSE_STATUS.ACTIVE,
      tier: LICENSE_TIER.CORE,
      userId: buyer.userId,
    })
    await signedInAdmin()

    await executeMutation(deleteUserMutation, { userId: buyer.userId })

    const [kept] = await db.select().from(license).where(eq(license.id, licenseId))
    expect(kept).toMatchObject({
      key: `KEY-${licenseId}`,
      polarCustomerId: `customer-${licenseId}`,
      polarOrderId: `order-${licenseId}`,
      status: LICENSE_STATUS.REVOKED,
      userId: null,
    })
  })
})
