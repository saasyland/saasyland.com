import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { omit } from "~/src/lib/collections/omit"
import { executeQuery } from "~/src/lib/testing/lib/query"
import { signOut } from "~/src/lib/testing/lib/session"

describe("current session query", () => {
  it("validates the incoming request's session through Better Auth", async () => {
    const request = new Request("http://localhost/app", { headers: { Cookie: "session-token" } })
    vi.mocked(getRequest).mockReturnValue(request)
    const session = createAuthSessionFixture()
    const getSession = vi.spyOn(auth.api, "getSession").mockResolvedValue(session)

    const clientSession = omit({ keys: ["token"], object: session.session })

    await expect(executeQuery(currentSessionQuery)).resolves.toStrictEqual({ session: clientSession, user: session.user })
    expect(getSession).toHaveBeenCalledExactlyOnceWith({ headers: request.headers })
  })

  it("reads the stored session when the cookie's copy says that the address is not confirmed, so a link opened on another device counts", async () => {
    const request = new Request("http://localhost/app", { headers: { Cookie: "session-token" } })
    vi.mocked(getRequest).mockReturnValue(request)
    const stored = createAuthSessionFixture()
    const copy = createAuthSessionFixture({ emailVerified: false })
    const getSession = vi.spyOn(auth.api, "getSession").mockResolvedValueOnce(copy).mockResolvedValueOnce(stored)

    await expect(executeQuery(currentSessionQuery)).resolves.toMatchObject({ user: { emailVerified: true } })
    expect(getSession).toHaveBeenLastCalledWith({ headers: request.headers, query: { disableCookieCache: true } })
  })

  it("returns null for a signed-out visitor", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/app"))
    signOut()

    await expect(executeQuery(currentSessionQuery)).resolves.toBeNull()
  })
})

describe("current session failures", () => {
  it("answers a failed session lookup with the generic error, and logs it instead of sending its message", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/app"))
    vi.spyOn(auth.api, "getSession").mockRejectedValue(new Error("D1 is unavailable at 10.0.0.3"))
    const logged = vi.spyOn(console, "error").mockReturnValue()

    await expect(executeQuery(currentSessionQuery)).rejects.toMatchObject({
      code: ERROR_CODES.INTERNAL_ERROR.code,
      message: ERROR_CODES.INTERNAL_ERROR.code,
    })
    expect(logged).toHaveBeenCalledOnce()
  })
})
