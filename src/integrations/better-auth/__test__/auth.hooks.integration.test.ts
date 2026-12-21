import { describe, expect, it } from "vite-plus/test"

import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"

import { EMAIL_MAX_LENGTH, IMAGE_URL_MAX_LENGTH, NAME_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { HTTP_STATUS, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"

import { BREACHED_PASSWORD } from "~/e2e/data/accounts"
import { ROUTES } from "~/src/routes"

const ORIGIN = "http://127.0.0.1:3000"
const STRONG_PASSWORD = "PolicyPassword123!"
const SHORT_PASSWORDS = ["a".repeat(PASSWORD_MIN_LENGTH - 1), "Aa1!Aa1!Aa1"]
const SHORT_PASSWORD = "a".repeat(PASSWORD_MIN_LENGTH - 1)
const PASSPHRASE = "correct horse battery staple"
const LONG_NAME = "n".repeat(NAME_MAX_LENGTH + 1)
const LONG_EMAIL = `${"e".repeat(EMAIL_MAX_LENGTH)}@example.test`
const LONG_IMAGE = `https://avatars.githubusercontent.com/${"i".repeat(IMAGE_URL_MAX_LENGTH)}`

let requestCount = 0

const post = async ({ body, path }: { readonly body: Record<string, unknown>; readonly path: string }): Promise<Response> => {
  requestCount += 1
  const response = await auth.handler(
    new Request(`${ORIGIN}${ROUTES.API.AUTH.BASE}${path}`, {
      body: JSON.stringify(body),
      headers: { [IP_ADDRESS_HEADER]: `203.0.113.${requestCount}`, "content-type": "application/json", origin: ORIGIN },
      method: "POST",
    }),
  )
  await flushWaitUntil()

  return response
}

const expectRejected = async (response: Response): Promise<void> => {
  expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
  await expect(response.json()).resolves.toMatchObject({ code: "VALIDATION_ERROR" })
}

const signUpBody = (overrides: Record<string, unknown> = {}) => ({
  email: `policy-${crypto.randomUUID()}@example.test`,
  name: "Policy Tester",
  password: STRONG_PASSWORD,
  ...overrides,
})

describe("auth input policy on Better Auth's own endpoints", () => {
  it.each(SHORT_PASSWORDS)("rejects a sign-up posted straight to Better Auth with the short password %s", async (password) => {
    await expectRejected(await post({ body: signUpBody({ password }), path: ROUTES.API.AUTH.SIGN_UP_EMAIL }))
  })

  it("accepts a long password without uppercase letters, digits or special characters", async () => {
    const response = await post({ body: signUpBody({ password: PASSPHRASE }), path: ROUTES.API.AUTH.SIGN_UP_EMAIL })

    expect(response.status).toBe(HTTP_STATUS.OK)
  })

  it("refuses a password found in a known data breach, after checking only a prefix of its hash", async () => {
    const response = await post({ body: signUpBody({ password: BREACHED_PASSWORD }), path: ROUTES.API.AUTH.SIGN_UP_EMAIL })

    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ code: "PASSWORD_COMPROMISED" })
  })

  it.each([
    { field: "name", value: LONG_NAME },
    { field: "email", value: LONG_EMAIL },
    { field: "image", value: LONG_IMAGE },
  ])("rejects a sign-up whose $field is longer than the forms allow", async ({ field, value }) => {
    await expectRejected(await post({ body: signUpBody({ [field]: value }), path: ROUTES.API.AUTH.SIGN_UP_EMAIL }))
  })

  it("lets a sign-up that meets the policy through to Better Auth", async () => {
    const response = await post({ body: signUpBody(), path: ROUTES.API.AUTH.SIGN_UP_EMAIL })

    expect(response.status).toBe(HTTP_STATUS.OK)
  })

  it.each([
    { body: { newPassword: SHORT_PASSWORD, token: "any-token" }, path: ROUTES.API.AUTH.RESET_PASSWORD },
    { body: { currentPassword: STRONG_PASSWORD, newPassword: SHORT_PASSWORD }, path: ROUTES.API.AUTH.CHANGE_PASSWORD },
    { body: { name: LONG_NAME }, path: ROUTES.API.AUTH.UPDATE_USER },
    { body: { image: LONG_IMAGE }, path: ROUTES.API.AUTH.UPDATE_USER },
    { body: { newEmail: "not-an-email" }, path: ROUTES.API.AUTH.CHANGE_EMAIL },
    { body: { email: "admin-made@example.test", name: "Made", password: SHORT_PASSWORD }, path: ROUTES.API.AUTH.ADMIN_CREATE_USER },
    { body: { newPassword: SHORT_PASSWORD, userId: "any-user" }, path: ROUTES.API.AUTH.ADMIN_SET_USER_PASSWORD },
    { body: { data: { name: LONG_NAME }, userId: "any-user" }, path: ROUTES.API.AUTH.ADMIN_UPDATE_USER },
  ])("rejects $path with input the forms would refuse, before Better Auth runs it", async ({ body, path }) => {
    await expectRejected(await post({ body, path }))
  })

  it("leaves endpoints without a policy, such as sign-in, to Better Auth", async () => {
    const response = await post({ body: { email: "nobody@example.test", password: "x" }, path: ROUTES.API.AUTH.SIGN_IN_EMAIL })

    expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED)
  })

  it("opens no session for a sign-up, whether Better Auth creates the account or refuses it", async () => {
    const created = await post({ body: signUpBody(), path: ROUTES.API.AUTH.SIGN_UP_EMAIL })
    const refused = await post({ body: signUpBody({ timezone: "Mars/Olympus_Mons" }), path: ROUTES.API.AUTH.SIGN_UP_EMAIL })

    expect(created.status).toBe(HTTP_STATUS.OK)
    expect(refused.status).toBe(HTTP_STATUS.BAD_REQUEST)
    expect(
      [...created.headers.getSetCookie(), ...refused.headers.getSetCookie()].filter((cookie) => cookie.includes("session_token=")),
    ).toStrictEqual([])
  })
})
