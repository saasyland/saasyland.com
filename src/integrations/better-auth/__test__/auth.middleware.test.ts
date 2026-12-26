import { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { authorized, clientAddress, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { COUNTRY_HEADER, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { AppError } from "~/src/modules/_core/utils/errors"
import { SECURITY_OUTCOME } from "~/src/modules/audit-log/audit-log.constants"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { withinRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"
import { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"
import { getUser } from "~/src/modules/user/use-cases/get-user"
import { getUsers } from "~/src/modules/user/use-cases/get-users"

import { withRequest } from "~/src/lib/http/with-request"

beforeEach(() => {
  vi.mocked(getRequest).mockImplementation(() => new Request("http://localhost/app"))
})

afterEach(() => vi.restoreAllMocks())

describe("server function request middleware", () => {
  it("returns data on success", async () => {
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => "done")

    await expect(action()).resolves.toBe("done")
  })

  it("preserves domain error codes without exposing private details", async () => {
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => {
        throw new AppError(ERROR_CODES.FORBIDDEN, "details")
      })

    await expect(action()).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN, message: ERROR_CODES.FORBIDDEN })
  })

  it("maps Better Auth errors to their translation key behind authorized and withRateLimit", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture())
    const action = createServerFn()
      .middleware([authorized()])
      .handler(() => {
        throw new APIError("BAD_REQUEST", { code: "INVALID_PASSWORD", message: "Invalid password" })
      })

    await expect(action()).rejects.toThrow("invalidPassword")
  })

  it("masks unexpected failures", async () => {
    vi.spyOn(console, "error").mockReturnValue()
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => {
        throw new Error("private database details")
      })

    await expect(action()).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR)
  })

  it("masks asynchronous failures and logs the original error only on the server", async () => {
    const error = new Error("private database details")
    const log = vi.spyOn(console, "error").mockReturnValue()
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => Promise.reject(error))

    await expect(action()).rejects.toMatchObject({ code: ERROR_CODES.INTERNAL_ERROR, message: ERROR_CODES.INTERNAL_ERROR })
    expect(log).toHaveBeenCalledExactlyOnceWith({ event: LOG_EVENT.SERVER_FUNCTION.REQUEST }, error)
  })

  it("preserves request headers through the middleware", async () => {
    const headers = new Headers({ "X-Request-ID": "request-123" })
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/", { headers }))
    const action = createServerFn()
      .middleware([withRequest])
      .handler(({ context }) => context.requestHeaders.get("X-Request-ID"))

    await expect(action()).resolves.toBe("request-123")
  })

  it("rejects invalid input before the handler runs", async () => {
    const handler = vi.fn<() => string>(() => "done")
    const schema = zod.object({ email: zod.email() })
    const action = createServerFn()
      .middleware([withRequest])
      .validator((input: zod.input<typeof schema>) => schema.parse(input))
      .handler(handler)

    await expect(action({ data: { email: "invalid" } })).rejects.toThrow(ERROR_CODES.VALIDATION)
    expect(handler).not.toHaveBeenCalled()
  })
})

describe("authorization middleware", () => {
  it("reads the route's session from the cookie and shares one read from session storage across a request's permission checks", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/admin"))
    const session = createAuthSessionFixture({ role: ROLE_CODES.ADMIN })
    const getSession = vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
    await getCurrentSession()
    const action = createServerFn()
      .middleware([authorized({ user: ["list"] }), authorized({ session: ["list"] })])
      .handler(({ context }) => context.auth.user.id)

    await expect(action()).resolves.toBe(session.user.id)
    expect(getSession).toHaveBeenCalledTimes(2)
    expect(getSession).toHaveBeenNthCalledWith(1, expect.objectContaining({ query: { disableCookieCache: false } }))
    expect(getSession).toHaveBeenNthCalledWith(2, expect.objectContaining({ query: { disableCookieCache: true } }))
  })

  it("rejects signed-out callers", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(null)

    await expect(
      createServerFn()
        .middleware([authorized()])
        .handler(() => "secret")(),
    ).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })

  it("rejects roles without permission", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))

    await expect(
      createServerFn()
        .middleware([authorized({ user: ["list"] })])
        .handler(() => "secret")(),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN)
  })

  it.each([
    { code: ERROR_CODES.FORBIDDEN, role: ROLE_CODES.CUSTOMER, twoFactorEnabled: false },
    { code: ERROR_CODES.TWO_FACTOR_REQUIRED, role: ROLE_CODES.EDITOR, twoFactorEnabled: false },
  ])("logs the account and the country of a $role whom a permission check refuses with $code", async ({ code, role, twoFactorEnabled }) => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/admin", { headers: { [COUNTRY_HEADER]: "de" } }))
    const session = createAuthSessionFixture({ role, twoFactorEnabled })
    vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
    const warn = vi.spyOn(console, "warn").mockReturnValue()

    await expect(
      createServerFn()
        .middleware([authorized({ admin: ["access"] })])
        .handler(() => "secret")(),
    ).rejects.toThrow(code)
    expect(warn).toHaveBeenCalledExactlyOnceWith({
      country: "DE",
      event: LOG_EVENT.SECURITY.PERMISSION_REFUSED,
      outcome: SECURITY_OUTCOME.REFUSED,
      reason: code,
      userId: session.user.id,
    })
  })

  it("provides the authenticated session to permitted handlers", async () => {
    const session = createAuthSessionFixture({ role: ROLE_CODES.ADMIN })
    vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
    const action = createServerFn()
      .middleware([authorized({ user: ["list"] })])
      .handler(({ context }) => context.auth.user.id)

    await expect(action()).resolves.toBe(session.user.id)
  })

  it.each([ROLE_CODES.ADMIN, ROLE_CODES.EDITOR])(
    "refuses a %s without two-factor authentication every permission it holds",
    async (role) => {
      vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role, twoFactorEnabled: false }))

      await expect(
        createServerFn()
          .middleware([authorized({ admin: ["access"] })])
          .handler(() => "secret")(),
      ).rejects.toThrow(ERROR_CODES.TWO_FACTOR_REQUIRED)
    },
  )

  it("lets staff without two-factor authentication use their own account", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN, twoFactorEnabled: false }))

    await expect(
      createServerFn()
        .middleware([authorized()])
        .handler(() => "own account")(),
    ).resolves.toBe("own account")
  })

  it("only requires a session when permission is omitted", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))

    await expect(
      createServerFn()
        .middleware([authorized()])
        .handler(() => "secret")(),
    ).resolves.toBe("secret")
  })
})

describe("rate limiting middleware", () => {
  it("uses Cloudflare's client IP and a separate action key", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/", { headers: { [IP_ADDRESS_HEADER]: "203.0.113.1" } }))
    const action = createServerFn()
      .middleware([withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: "test" })])
      .handler(() => "done")

    await expect(action()).resolves.toBe("done")
    await expect(withinRateLimit({ key: "test:203.0.113.1", limit: 1, windowSeconds: 60 })).resolves.toBe(false)
  })

  it("rejects attempts over the configured limit", async () => {
    const action = createServerFn()
      .middleware([withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: "test" })])
      .handler(() => "done")
    for (let count = 0; count < RATE_LIMITS.SENSITIVE.max; count++) {
      await action()
    }

    await expect(action()).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS)
  })

  it("counts every address in one IPv6 /64 against the same limit", async () => {
    const action = createServerFn()
      .middleware([withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: "test" })])
      .handler(() => "done")
    for (let count = 1; count <= RATE_LIMITS.SENSITIVE.max; count++) {
      vi.mocked(getRequest).mockReturnValue(
        new Request("http://localhost/", { headers: { [IP_ADDRESS_HEADER]: `2001:db8:1:2::${count}` } }),
      )
      await action()
    }

    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/", { headers: { [IP_ADDRESS_HEADER]: "2001:db8:1:2:ffff::1" } }))

    await expect(action()).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS)
  })

  it("rejects requests when its storage is unavailable", async () => {
    vi.spyOn(db, "batch").mockRejectedValueOnce(new Error("offline"))
    vi.spyOn(console, "error").mockReturnValue()
    const action = createServerFn()
      .middleware([withRateLimit({ ...RATE_LIMITS.SENSITIVE, kind: "test" })])
      .handler(() => "done")

    await expect(action()).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS)
  })
})

describe("client address", () => {
  it("passes a single IPv4 address through", () => {
    expect(clientAddress(new Headers({ [IP_ADDRESS_HEADER]: "203.0.113.1" }))).toBe("203.0.113.1")
  })

  it("groups IPv6 clients by their /64 prefix", () => {
    const prefix = "2001:0db8:0001:0002:0000:0000:0000:0000"

    expect(clientAddress(new Headers({ [IP_ADDRESS_HEADER]: "2001:db8:1:2:3:4:5:6" }))).toBe(prefix)
    expect(clientAddress(new Headers({ [IP_ADDRESS_HEADER]: "2001:db8:1:2:ffff::1" }))).toBe(prefix)
  })

  it("ignores multi-hop and missing headers like Better Auth's limiter", () => {
    expect(clientAddress(new Headers({ [IP_ADDRESS_HEADER]: "203.0.113.1, 198.51.100.2" }))).toBe("127.0.0.1")
    expect(clientAddress(new Headers({ "X-Forwarded-For": "203.0.113.1" }))).toBe("127.0.0.1")
  })
})

describe("RPC input boundaries", () => {
  it("rejects an invalid record identifier before a permission-checked handler reads storage", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))
    const readStorage = vi.fn<() => string>(() => "record")
    const schema = zod.object({ recordId: zod.string().min(1) })
    const readRecord = createServerFn()
      .middleware([authorized({ user: ["get"] })])
      .validator((input: zod.input<typeof schema>) => schema.parse(input))
      .handler(readStorage)

    await expect(readRecord({ data: { recordId: "" } })).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION })
    expect(readStorage).not.toHaveBeenCalled()
  })

  it("getUser rejects an invalid user identifier before storage access", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))

    await expect(getUser({ data: { userId: "" } })).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION })
  })

  it("returns a localized validation code for invalid page sizes", async () => {
    vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN }))

    await expect(getUsers({ data: { pageSize: 101 } })).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION })
  })
})
