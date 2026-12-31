import { BetterFetchError } from "@better-fetch/fetch"
import { APIError } from "better-auth/api"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authError, authErrorKey, isAuthErrorKey } from "~/src/integrations/better-auth/auth.errors"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"

const RATE_LIMIT_BODY = { message: "Too many requests. Please try again later." }
const PROVIDER_CALLBACK_CODES = new Set([
  "ACCESS_DENIED",
  "INVALID_REQUEST",
  "INVALID_SCOPE",
  "SERVER_ERROR",
  "TEMPORARILY_UNAVAILABLE",
  "UNAUTHORIZED_CLIENT",
  "UNSUPPORTED_RESPONSE_TYPE",
])
const BETTER_AUTH_SOURCES = [
  "api/routes/callback.mjs",
  "api/routes/session.mjs",
  "oauth2/errors.mjs",
  "oauth2/link-account.mjs",
  "oauth2/state.mjs",
  "state.mjs",
]

const readBetterAuthSource = (path: string): string => readFileSync(resolve("node_modules/better-auth/dist", path), "utf8")

describe("auth error key", () => {
  it("maps every declared code carried on the error, on its body or in a redirect", () => {
    for (const [code, key] of Object.entries(AUTH.ERROR_MESSAGES)) {
      expect(authErrorKey({ code })).toBe(key)
      expect(authErrorKey({ body: { code } })).toBe(key)
      expect(authErrorKey({ code: code.toLowerCase() })).toBe(key)
    }
  })

  it("groups related Better Auth codes onto one user-facing message", () => {
    expect(authErrorKey(new APIError(HTTP.STATUS.UNAUTHORIZED, { code: ERROR_CODES.UNAUTHORIZED.code, message: "Unauthorized" }))).toBe(
      "sessionExpired",
    )
    expect(authErrorKey({ body: { code: ERROR_CODES.SESSION_NOT_FRESH.code } })).toBe("sessionExpired")
    expect(authErrorKey({ code: ERROR_CODES.YOU_ARE_NOT_ALLOWED_TO_BAN_USERS.code })).toBe("forbidden")
    expect(authErrorKey({ code: ERROR_CODES.TOKEN_EXPIRED.code })).toBe(authErrorKey({ code: ERROR_CODES.INVALID_TOKEN.code }))
    expect(authErrorKey({ code: ERROR_CODES.INVALID_REDIRECT_URL.code })).toBe("requestBlocked")
  })

  it("maps Better Auth rate-limit rejections, which carry no code, to the retry message", () => {
    expect(authErrorKey({ ...RATE_LIMIT_BODY, status: HTTP.STATUS.TOO_MANY_REQUESTS, statusText: "Too Many Requests" })).toBe(
      AUTH.ERROR_MESSAGES.TOO_MANY_REQUESTS,
    )
    expect(authErrorKey(new BetterFetchError(HTTP.STATUS.TOO_MANY_REQUESTS, "Too Many Requests", RATE_LIMIT_BODY))).toBe(
      AUTH.ERROR_MESSAGES.TOO_MANY_REQUESTS,
    )
    expect(authErrorKey(new APIError(HTTP.STATUS.TOO_MANY_REQUESTS, RATE_LIMIT_BODY))).toBe(AUTH.ERROR_MESSAGES.TOO_MANY_REQUESTS)
    expect(authErrorKey({ code: "NOT_A_REAL_CODE", status: HTTP.STATUS.TOO_MANY_REQUESTS })).toBe(AUTH.ERROR_MESSAGES.TOO_MANY_REQUESTS)
  })

  it("keeps a specific code ahead of its 429 status", () => {
    const locked = new APIError(HTTP.STATUS.TOO_MANY_REQUESTS, ERROR_CODES.ACCOUNT_TEMPORARILY_LOCKED)

    expect(locked.statusCode).toBe(HTTP.STATUS.TOO_MANY_REQUESTS)
    expect(authErrorKey(locked)).toBe(AUTH.ERROR_MESSAGES.ACCOUNT_TEMPORARILY_LOCKED)
  })

  it.each([
    ["a string", "invalid"],
    ["null", null],
    ["an empty object", {}],
    ["a numeric code", { code: 404 }],
    ["an unknown code", { code: "NOT_A_REAL_CODE" }],
    ["an empty body", { body: {} }],
    ["a numeric body code", { body: { code: 500 } }],
    ["a named status without a status code", { status: ERROR_CODES.TOO_MANY_REQUESTS.code }],
    ["another failure status", { status: HTTP.STATUS.INTERNAL_SERVER_ERROR, statusCode: HTTP.STATUS.INTERNAL_SERVER_ERROR }],
  ])("returns the generic message for %s", (_label, error) => {
    expect(authErrorKey(error)).toBe(AUTH.ERROR_MESSAGES.INTERNAL_ERROR)
  })

  it.each(["constructor", "toString", "__proto__"])("rejects inherited object keys: %s", (code) => {
    expect(authErrorKey({ code })).toBe(AUTH.ERROR_MESSAGES.INTERNAL_ERROR)
    expect(authErrorKey({ body: { code } })).toBe(AUTH.ERROR_MESSAGES.INTERNAL_ERROR)
  })
})

describe(authError, () => {
  it.each([ERROR_CODES.INVALID_PASSWORD, ERROR_CODES.YOU_CANNOT_REMOVE_YOURSELF])("finds the entry of $code", (refusal) => {
    expect(authError(APIError.from(HTTP.STATUS.BAD_REQUEST, refusal))).toBe(refusal)
  })

  it("takes a rejection of the rate limiter, which carries no code, for too many requests", () => {
    expect(authError(new APIError(HTTP.STATUS.TOO_MANY_REQUESTS, RATE_LIMIT_BODY))).toBe(ERROR_CODES.TOO_MANY_REQUESTS)
  })

  it("keeps a code that the table does not have on the server", () => {
    expect(authError(new APIError(HTTP.STATUS.BAD_REQUEST, { code: "NOT_A_REAL_CODE" }))).toBe(ERROR_CODES.INTERNAL_ERROR)
  })
})

describe("auth error key from a redirect search param", () => {
  it.each([
    [TESTING.OAUTH_REDIRECT_ERROR.ACCESS_DENIED, "signInCancelled"],
    ["Access_Denied", "signInCancelled"],
    [TESTING.OAUTH_REDIRECT_ERROR.STATE_MISMATCH, "socialSignInFailed"],
    [TESTING.OAUTH_REDIRECT_ERROR.ACCOUNT_NOT_LINKED, "accountNotLinked"],
    [ERROR_CODES.EMAIL_NOT_VERIFIED.code.toLowerCase(), "emailNotVerified"],
    [ERROR_CODES.BANNED_USER.code, "accountSuspended"],
    [ERROR_CODES.BANNED_USER.code.toLowerCase(), "accountSuspended"],
    [ERROR_CODES.INVALID_CODE.code.toLowerCase(), "invalidCode"],
    [ERROR_CODES.INVALID_TOKEN.code, "invalidLink"],
    ["UNKNOWN", "unknownError"],
    ["<script>alert(1)</script>", "unknownError"],
  ])("maps %s to %s", (code, key) => {
    expect(authErrorKey({ code })).toBe(key)
  })
})

describe("installed Better Auth error codes", () => {
  it("maps only codes of the one table, of an OAuth provider or of a redirect of Better Auth", () => {
    const sources = BETTER_AUTH_SOURCES.map((path) => readBetterAuthSource(path)).join("\n")

    const unsentCodes = Object.keys(AUTH.ERROR_MESSAGES)
      .filter((code) => !Object.hasOwn(ERROR_CODES, code))
      .filter((code) => !PROVIDER_CALLBACK_CODES.has(code))
      .map((code) => ({ code, redirectCode: code.toLowerCase() }))
      .filter(
        ({ code, redirectCode }) =>
          ![`code: "${code}"`, `"${redirectCode}"`, `"${redirectCode.replaceAll("_", " ")}"`].some((text) => sources.includes(text)),
      )

    expect(unsentCodes).toStrictEqual([])
  })

  it("still answers rate-limited requests without an error code", () => {
    const limiter = readBetterAuthSource("api/rate-limiter/index.mjs")

    expect(limiter).toContain(`JSON.stringify({ message: "${RATE_LIMIT_BODY.message}" })`)
    expect(limiter).toContain("status: 429")
  })
})

describe(isAuthErrorKey, () => {
  it.each(Object.values(AUTH.ERROR_MESSAGES))("accepts the message key %s", (key) => {
    expect(isAuthErrorKey(key)).toBe(true)
  })

  it("refuses a missing key and a text that is not one", () => {
    expect(isAuthErrorKey()).toBe(false)
    expect(isAuthErrorKey("")).toBe(false)
    expect(isAuthErrorKey(ERROR_CODES.INVALID_CODE.code)).toBe(false)
  })
})
