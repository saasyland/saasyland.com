import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"

import {
  browserHeaders,
  browserRequest,
  createTestAccount,
  findUser,
  sessionCookie,
  withoutCookieCache,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { SESSION_COOKIE_CACHE_SECONDS } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { getRequestSession } from "~/src/integrations/better-auth/auth.session"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { session } from "~/src/modules/session/session.schema"

import { MILLISECONDS_PER_SECOND } from "~/src/lib/duration"

import { ROUTES } from "~/src/routes"

const requestWith = (headers: Headers): Request => browserRequest(ROUTES.APP.INDEX, { headers })

const signUpWithCookieCache = async () => {
  const account = createTestAccount()
  const { headers } = await auth.api.signUpEmail({ body: account, headers: browserHeaders(), returnHeaders: true })
  await flushWaitUntil()
  const { id } = await findUser(account.email)
  return { headers: browserHeaders({ cookie: sessionCookie(headers, { cookieCache: true }) }), userId: id }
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

    await expect(getRequestSession(requestWith(headers))).resolves.toMatchObject({ user: { id: userId } })
    expect(findSession).not.toHaveBeenCalled()
  })

  it("keeps reading a revoked session from its cookie while the cookie is younger than the cache's lifetime", async () => {
    const { headers, userId } = await signUpWithCookieCache()
    await db.delete(session)

    await expect(getRequestSession(requestWith(headers))).resolves.toMatchObject({ user: { id: userId } })
    const expired = requestWith(withoutCookieCache(headers))
    await expect(getRequestSession(expired)).resolves.toBeNull()
  })

  it(`reads session storage again once the cookie is ${String(SESSION_COOKIE_CACHE_SECONDS)} seconds old, so a revoked session ends then`, async () => {
    const { headers } = await signUpWithCookieCache()
    await db.delete(session)
    vi.useFakeTimers({ now: Date.now() + (SESSION_COOKIE_CACHE_SECONDS + 1) * MILLISECONDS_PER_SECOND, toFake: ["Date"] })

    await expect(getRequestSession(requestWith(headers))).resolves.toBeNull()
  })
})
