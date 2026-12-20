import { getRequest } from "@tanstack/react-start/server"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"
import { signOut } from "~/src/platform/testing/lib/session"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { getCurrentSessionQuery, recheckSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { omit } from "~/src/lib/omit"

afterEach(() => vi.restoreAllMocks())

describe("current session query", () => {
  it("validates the incoming request's session through Better Auth", async () => {
    const request = new Request("http://localhost/app", { headers: { Cookie: "session-token" } })
    vi.mocked(getRequest).mockReturnValue(request)
    const session = createAuthSessionFixture()
    const getSession = vi.spyOn(auth.api, "getSession").mockResolvedValue(session)

    const clientSession = omit({ keys: ["token"], object: session.session })

    await expect(executeQuery(getCurrentSessionQuery)).resolves.toStrictEqual({ session: clientSession, user: session.user })
    expect(getSession).toHaveBeenCalledExactlyOnceWith({ headers: request.headers, query: { disableCookieCache: false } })
  })

  it("reads the stored session when the cookie's copy says that the address is not confirmed, so a link opened on another device counts", async () => {
    const request = new Request("http://localhost/app", { headers: { Cookie: "session-token" } })
    vi.mocked(getRequest).mockReturnValue(request)
    const stored = createAuthSessionFixture()
    const copy = { ...stored, user: { ...stored.user, emailVerified: false } }
    const getSession = vi.spyOn(auth.api, "getSession").mockResolvedValueOnce(copy).mockResolvedValueOnce(stored)

    await expect(executeQuery(getCurrentSessionQuery)).resolves.toMatchObject({ user: { emailVerified: true } })
    expect(getSession).toHaveBeenLastCalledWith({ headers: request.headers, query: { disableCookieCache: true } })
  })

  it("returns null for a signed-out visitor", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/app"))
    signOut()

    await expect(executeQuery(getCurrentSessionQuery)).resolves.toBeNull()
  })

  it("rechecks through the same server function into an entry of its own that it keeps for no one", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/app"))
    signOut()

    await expect(executeQuery(recheckSessionQuery)).resolves.toBeNull()
    expect(recheckSessionQuery.queryKey).not.toStrictEqual(getCurrentSessionQuery.queryKey)
    expect(recheckSessionQuery).toMatchObject({ gcTime: 0, staleTime: 0 })
  })
})

describe("current session failures", () => {
  it("answers a failed session lookup with the generic error, and logs it instead of sending its message", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/app"))
    vi.spyOn(auth.api, "getSession").mockRejectedValue(new Error("D1 is unavailable at 10.0.0.3"))
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})

    await expect(executeQuery(getCurrentSessionQuery)).rejects.toMatchObject({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: ERROR_CODES.INTERNAL_ERROR,
    })
    expect(logged).toHaveBeenCalledOnce()
  })
})
