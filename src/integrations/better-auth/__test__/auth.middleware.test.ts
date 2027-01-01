import { createServerFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"
import { APIError } from "better-auth/api"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"
import type * as zod from "zod"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authorized, signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { AppError } from "~/src/modules/_core/utils/errors"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { clientAddress, withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"
import { withinRateLimit } from "~/src/modules/rate-limit/rate-limit.server"
import { getUser } from "~/src/modules/user/use-cases/get-user"
import { getUsers } from "~/src/modules/user/use-cases/get-users"

import { withRequest } from "~/src/lib/http/with-request"
import { signInAs, signOut } from "~/src/lib/testing/lib/session"

beforeEach(() => {
  vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/app"))
})

describe("server function request middleware", () => {
  it("returns data on success", async () => {
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => "done")

    await expect(action()).resolves.toBe("done")
  })

  it("answers with the code of a refusal", async () => {
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => {
        throw new AppError(ERROR_CODES.FORBIDDEN)
      })

    await expect(action()).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code, message: ERROR_CODES.FORBIDDEN.code })
  })

  it("answers with the code of Better Auth", async () => {
    signInAs()
    const action = createServerFn()
      .middleware([signedIn])
      .handler(() => {
        throw APIError.from(HTTP.STATUS.BAD_REQUEST, ERROR_CODES.INVALID_PASSWORD)
      })

    await expect(action()).rejects.toMatchObject({ code: ERROR_CODES.INVALID_PASSWORD.code, message: ERROR_CODES.INVALID_PASSWORD.code })
  })

  it("masks unexpected failures", async () => {
    vi.spyOn(console, "error").mockReturnValue()
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => {
        throw new Error("private database details")
      })

    await expect(action()).rejects.toThrow(ERROR_CODES.INTERNAL_ERROR.code)
  })

  it("masks asynchronous failures and logs the original error only on the server", async () => {
    const error = new Error("private database details")
    const log = vi.spyOn(console, "error").mockReturnValue()
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => Promise.reject(error))

    await expect(action()).rejects.toMatchObject({ code: ERROR_CODES.INTERNAL_ERROR.code, message: ERROR_CODES.INTERNAL_ERROR.code })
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
    const schema = testingZodSchemas.emailForm
    const action = createServerFn()
      .middleware([withRequest])
      .validator((input: zod.input<typeof schema>) => schema.parse(input))
      .handler(handler)

    await expect(action({ data: { email: "invalid" } })).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
    expect(handler).not.toHaveBeenCalled()
  })
})

describe("authorization middleware", () => {
  it.each([
    { disableCookieCache: false, method: HTTP.METHOD.GET, name: "a signed-in read may use the session of the cookie" },
    { disableCookieCache: true, method: HTTP.METHOD.POST, name: "a signed-in write reads the session from the database" },
  ])("$name", async ({ disableCookieCache, method }) => {
    const headers = new Headers({ cookie: "session" })
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/app", { headers }))
    const session = createAuthSessionFixture()
    const getSession = vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
    const action = createServerFn({ method })
      .middleware([signedIn])
      .handler(({ context }) => context.auth.user.id)

    await expect(action()).resolves.toBe(session.user.id)
    expect(getSession).toHaveBeenCalledExactlyOnceWith({ headers, query: { disableCookieCache } })
  })

  it.each([HTTP.METHOD.GET, HTTP.METHOD.POST])("a %s that needs a permission reads the session from the database", async (method) => {
    const headers = new Headers({ cookie: "session" })
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/admin", { headers }))
    const session = createAuthSessionFixture({ role: AUTH.ROLE.ADMIN })
    const getSession = vi.spyOn(auth.api, "getSession").mockResolvedValue(session)
    const action = createServerFn({ method })
      .middleware([authorized({ user: ["list"] })])
      .handler(({ context }) => context.auth.user.id)

    await expect(action()).resolves.toBe(session.user.id)
    expect(getSession).toHaveBeenCalledExactlyOnceWith({ headers, query: { disableCookieCache: true } })
  })

  it("rejects signed-out callers, with a permission to check or without one", async () => {
    signOut()

    await expect(
      createServerFn()
        .middleware([signedIn])
        .handler(() => "secret")(),
    ).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
    await expect(
      createServerFn()
        .middleware([authorized({ user: ["list"] })])
        .handler(() => "secret")(),
    ).rejects.toThrow(ERROR_CODES.UNAUTHORIZED.code)
  })

  it("rejects roles without permission", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(
      createServerFn()
        .middleware([authorized({ user: ["list"] })])
        .handler(() => "secret")(),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })

  it.each([
    { code: ERROR_CODES.FORBIDDEN.code, role: AUTH.ROLE.CUSTOMER, twoFactorEnabled: false },
    { code: ERROR_CODES.TWO_FACTOR_NOT_ENABLED.code, role: AUTH.ROLE.EDITOR, twoFactorEnabled: false },
  ])("logs the account and the country of a $role whom a permission check refuses with $code", async ({ code, role, twoFactorEnabled }) => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/admin", { headers: { [HTTP.HEADER.COUNTRY]: "de" } }))
    const session = createAuthSessionFixture({ role, twoFactorEnabled })
    signInAs(session.user)
    const warn = vi.spyOn(console, "warn").mockReturnValue()

    await expect(
      createServerFn()
        .middleware([authorized({ admin: ["access"] })])
        .handler(() => "secret")(),
    ).rejects.toThrow(code)
    expect(warn).toHaveBeenCalledExactlyOnceWith({
      country: "DE",
      event: LOG_EVENT.SECURITY.PERMISSION_REFUSED,
      outcome: AUDIT_LOG.SECURITY_OUTCOME.REFUSED,
      reason: code,
      userId: session.user.id,
    })
  })

  it("provides the authenticated session to permitted handlers", async () => {
    const session = createAuthSessionFixture({ role: AUTH.ROLE.ADMIN })
    signInAs(session.user)
    const action = createServerFn()
      .middleware([authorized({ user: ["list"] })])
      .handler(({ context }) => context.auth.user.id)

    await expect(action()).resolves.toBe(session.user.id)
  })

  it.each([AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR])("refuses a %s without two-factor authentication every permission it holds", async (role) => {
    signInAs({ role, twoFactorEnabled: false })

    await expect(
      createServerFn()
        .middleware([authorized({ admin: ["access"] })])
        .handler(() => "secret")(),
    ).rejects.toThrow(ERROR_CODES.TWO_FACTOR_NOT_ENABLED.code)
  })

  it("lets staff without two-factor authentication use their own account", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN, twoFactorEnabled: false })

    await expect(
      createServerFn()
        .middleware([signedIn])
        .handler(() => "own account")(),
    ).resolves.toBe("own account")
  })

  it("lets every role through where being signed in is enough", async () => {
    signInAs({ role: AUTH.ROLE.CUSTOMER })

    await expect(
      createServerFn()
        .middleware([signedIn])
        .handler(() => "secret")(),
    ).resolves.toBe("secret")
  })
})

describe("rate limiting middleware", () => {
  it("uses Cloudflare's client IP and a separate action key", async () => {
    vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/", { headers: { [HTTP.HEADER.IP_ADDRESS]: "203.0.113.1" } }))
    const action = createServerFn()
      .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_EMAIL })])
      .handler(() => "done")

    await expect(action()).resolves.toBe("done")
    await expect(
      withinRateLimit({ key: [...ACCOUNT.MUTATION_KEYS.CHANGE_EMAIL, "203.0.113.1"].join(":"), limit: 1, windowSeconds: 60 }),
    ).resolves.toBe(false)
  })

  it("rejects attempts over the configured limit", async () => {
    const action = createServerFn()
      .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_EMAIL })])
      .handler(() => "done")
    await Array.fromAsync({ length: RATE_LIMIT.LIMITS.SENSITIVE.max }, () => action())

    await expect(action()).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS.code)
  })

  it("counts every address in one IPv6 /64 against the same limit", async () => {
    const action = createServerFn()
      .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_EMAIL })])
      .handler(() => "done")
    await Array.fromAsync({ length: RATE_LIMIT.LIMITS.SENSITIVE.max }, async (_, count) => {
      vi.mocked(getRequest).mockReturnValue(
        new Request("http://localhost/", { headers: { [HTTP.HEADER.IP_ADDRESS]: `2001:db8:1:2::${count + 1}` } }),
      )
      await action()
    })

    vi.mocked(getRequest).mockReturnValue(
      new Request("http://localhost/", { headers: { [HTTP.HEADER.IP_ADDRESS]: "2001:db8:1:2:ffff::1" } }),
    )

    await expect(action()).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS.code)
  })

  it("rejects requests when its storage is unavailable", async () => {
    vi.spyOn(db, "batch").mockRejectedValueOnce(new Error("offline"))
    vi.spyOn(console, "error").mockReturnValue()
    const action = createServerFn()
      .middleware([withRateLimit({ ...RATE_LIMIT.LIMITS.SENSITIVE, mutationKey: ACCOUNT.MUTATION_KEYS.CHANGE_EMAIL })])
      .handler(() => "done")

    await expect(action()).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS.code)
  })
})

describe("client address", () => {
  it("passes a single IPv4 address through", () => {
    expect(clientAddress(new Headers({ [HTTP.HEADER.IP_ADDRESS]: "203.0.113.1" }))).toBe("203.0.113.1")
  })

  it("groups IPv6 clients by their /64 prefix", () => {
    const prefix = "2001:0db8:0001:0002:0000:0000:0000:0000"

    expect(clientAddress(new Headers({ [HTTP.HEADER.IP_ADDRESS]: "2001:db8:1:2:3:4:5:6" }))).toBe(prefix)
    expect(clientAddress(new Headers({ [HTTP.HEADER.IP_ADDRESS]: "2001:db8:1:2:ffff::1" }))).toBe(prefix)
  })

  it("ignores multi-hop and missing headers like Better Auth's limiter", () => {
    expect(clientAddress(new Headers({ [HTTP.HEADER.IP_ADDRESS]: "203.0.113.1, 198.51.100.2" }))).toBe("127.0.0.1")
    expect(clientAddress(new Headers({ "X-Forwarded-For": "203.0.113.1" }))).toBe("127.0.0.1")
  })
})

describe("RPC input boundaries", () => {
  it("rejects an invalid record identifier before a permission-checked handler reads storage", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })
    const readStorage = vi.fn<() => string>(() => "record")
    const schema = testingZodSchemas.recordInput
    const readRecord = createServerFn()
      .middleware([authorized({ user: ["get"] })])
      .validator((input: zod.input<typeof schema>) => schema.parse(input))
      .handler(readStorage)

    await expect(readRecord({ data: { recordId: "" } })).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION_ERROR.code })
    expect(readStorage).not.toHaveBeenCalled()
  })

  it("getUser rejects an invalid user identifier before storage access", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    await expect(getUser({ data: { userId: "" } })).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION_ERROR.code })
  })

  it("returns a localized validation code for invalid page sizes", async () => {
    signInAs({ role: AUTH.ROLE.ADMIN })

    await expect(getUsers({ data: { pageSize: 101 } })).rejects.toMatchObject({ code: ERROR_CODES.VALIDATION_ERROR.code })
  })
})
