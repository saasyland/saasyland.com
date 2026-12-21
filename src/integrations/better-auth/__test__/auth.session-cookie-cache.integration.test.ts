import { eq } from "drizzle-orm"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { executeQuery } from "~/src/platform/testing/lib/query"
import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"

import {
  browserHeaders,
  browserRequest,
  emailToken,
  findUser,
  postJson,
  promoteToAdmin,
  sessionCookie,
  signUp,
  signUpAndVerify,
  withoutCookieCache,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { DEFAULT_ROLE_CODE } from "~/src/integrations/better-auth/auth.access"
import { SESSION_COOKIE_CACHE_SECONDS } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { getRequestSession } from "~/src/integrations/better-auth/auth.session"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { session } from "~/src/modules/session/session.schema"
import { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"
import { banUser } from "~/src/modules/user/use-cases/ban-user"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import { updatePreferences } from "~/src/modules/user/use-cases/update-preferences"
import { user } from "~/src/modules/user/user.schema"

import { ROUTES } from "~/src/routes"

const current = vi.hoisted(() => ({ request: new Request("http://localhost/") }))

vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => ({
  ...(await importOriginal()),
  getRequest: () => current.request,
}))

const requestWith = ({ headers, init = {} }: { readonly headers: Headers; readonly init?: RequestInit }): Request =>
  browserRequest({ init: { headers, ...init }, pathname: ROUTES.APP.INDEX })

const asRead = (headers: Headers): void => {
  current.request = requestWith({ headers })
}

const asWrite = (headers: Headers): void => {
  current.request = requestWith({ headers, init: { method: "POST" } })
}

const authPath = (path: string): string => `${ROUTES.API.AUTH.BASE}${path}`

const signUpWithCookieCache = async () => {
  const account = await signUp()
  const { headers } = await auth.api.verifyEmail({
    headers: browserHeaders(),
    query: { token: emailToken({ path: ROUTES.AUTH.VERIFY_EMAIL, recipient: account.email }) },
    returnHeaders: true,
  })
  await flushWaitUntil()
  const { id } = await findUser(account.email)

  return { headers: browserHeaders({ cookie: sessionCookie({ cookieCache: true, response: headers }) }), userId: id }
}

const signInAsCachedAdmin = async () => {
  const { headers, userId } = await signUpAndVerify()
  await promoteToAdmin({ userId })
  const { headers: cached } = await auth.api.getSession({ headers, returnHeaders: true })

  return { cookie: [headers.get("cookie"), sessionCookie({ cookieCache: true, response: cached })].join("; "), userId }
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("session cookie cache", () => {
  it("reads a signed-in request's session from its signed cookie, without session storage", async () => {
    const { headers, userId } = await signUpWithCookieCache()
    const context = await auth.$context
    const findSession = vi.spyOn(context.internalAdapter, "findSession")

    await expect(getRequestSession(requestWith({ headers }))).resolves.toMatchObject({ user: { id: userId } })
    expect(findSession).not.toHaveBeenCalled()
  })

  it("keeps reading a revoked session from its cookie while the cookie is younger than the cache's lifetime", async () => {
    const { headers, userId } = await signUpWithCookieCache()
    await db.delete(session)

    await expect(getRequestSession(requestWith({ headers }))).resolves.toMatchObject({ user: { id: userId } })

    const expired = requestWith({ headers: withoutCookieCache(headers) })

    await expect(getRequestSession(expired)).resolves.toBeNull()
  })

  it(`reads session storage again once the cookie is ${String(SESSION_COOKIE_CACHE_SECONDS)} seconds old, so a revoked session ends then`, async () => {
    const { headers } = await signUpWithCookieCache()
    await db.delete(session)
    vi.useFakeTimers({ now: Date.now() + (SESSION_COOKIE_CACHE_SECONDS + 1) * MILLISECONDS_PER_SECOND, toFake: ["Date"] })

    await expect(getRequestSession(requestWith({ headers }))).resolves.toBeNull()
  })
})

describe("session cookie cache for writes", () => {
  it("refuses a demoted admin's server functions that need a permission at once, the reads as well as the writes", async () => {
    const { cookie, userId } = await signInAsCachedAdmin()
    const { email } = await signUp()
    const target = await findUser(email)
    await db.update(user).set({ role: DEFAULT_ROLE_CODE }).where(eq(user.id, userId))

    asRead(browserHeaders({ cookie }))

    await expect(executeQuery(getUsersPageQuery())).rejects.toThrow(ERROR_CODES.FORBIDDEN)

    asWrite(browserHeaders({ cookie }))

    await expect(banUser({ data: { userId: target.id } })).rejects.toThrow(ERROR_CODES.FORBIDDEN)
    await expect(findUser(target.email)).resolves.toMatchObject({ banned: false })
  })

  it("refuses a revoked admin session's read that needs a permission at once", async () => {
    const { cookie } = await signInAsCachedAdmin()
    await db.delete(session)

    asRead(browserHeaders({ cookie }))

    await expect(executeQuery(getUsersPageQuery())).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })

  it("refuses a revoked session's server function that writes at once, while a read may still use the cookie", async () => {
    const { headers, userId } = await signUpWithCookieCache()
    await db.delete(session)

    asRead(headers)

    await expect(getCurrentSession()).resolves.toMatchObject({ user: { id: userId } })

    asWrite(headers)

    await expect(updatePreferences({ data: { timezone: "Asia/Tokyo" } })).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })

  it("refuses a revoked session's write to a Better Auth endpoint at once, while its session read may still use the cookie", async () => {
    const { headers, userId } = await signUpWithCookieCache()
    const cookie = present(headers.get("cookie"))
    await db.delete(session)

    const read = await auth.handler(
      browserRequest({ init: { headers: browserHeaders({ cookie }) }, pathname: authPath(ROUTES.API.AUTH.GET_SESSION) }),
    )

    await expect(read.json()).resolves.toMatchObject({ session: { userId } })

    const write = await auth.handler(
      postJson({ body: { name: "Revoked Writer" }, browser: { cookie }, pathname: authPath(ROUTES.API.AUTH.UPDATE_USER) }),
    )

    expect(write.status).toBe(HTTP_STATUS.UNAUTHORIZED)
  })

  it("refuses a revoked session's write to the customer portal at once, through the verified-address check before it", async () => {
    const { headers } = await signUpWithCookieCache()
    const cookie = present(headers.get("cookie"))
    await db.delete(session)

    const write = await auth.handler(postJson({ body: {}, browser: { cookie }, pathname: authPath(ROUTES.API.AUTH.POLAR.CUSTOMER_PORTAL) }))

    expect(write.status).toBe(HTTP_STATUS.UNAUTHORIZED)
  })

  it("refuses a demoted admin's write to Better Auth's admin endpoints at once", async () => {
    const { cookie, userId } = await signInAsCachedAdmin()
    const { email } = await signUp()
    const target = await findUser(email)
    await db.update(user).set({ role: DEFAULT_ROLE_CODE }).where(eq(user.id, userId))

    const write = await auth.handler(
      postJson({ body: { userId: target.id }, browser: { cookie }, pathname: authPath(ROUTES.API.AUTH.ADMIN_BAN_USER) }),
    )

    expect(write.status).toBe(HTTP_STATUS.FORBIDDEN)
    await expect(findUser(target.email)).resolves.toMatchObject({ banned: false })
  })

  it("refuses a demoted admin's read of Better Auth's admin endpoints at once", async () => {
    const { cookie, userId } = await signInAsCachedAdmin()
    await db.update(user).set({ role: DEFAULT_ROLE_CODE }).where(eq(user.id, userId))

    const read = await auth.handler(
      browserRequest({ init: { headers: browserHeaders({ cookie }) }, pathname: authPath(ROUTES.API.AUTH.ADMIN_LIST_USERS) }),
    )

    expect(read.status).toBe(HTTP_STATUS.FORBIDDEN)
  })
})
