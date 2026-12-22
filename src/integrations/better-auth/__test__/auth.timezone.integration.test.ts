import { eq } from "drizzle-orm"
import { describe, expect, it } from "vite-plus/test"

import { TEST_APP_URL, createTestRequestUrl } from "~/src/platform/testing/lib/test-request"
import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { HTTP_STATUS, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { user } from "~/src/modules/user/user.schema"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { ROUTES } from "~/src/routes"

const { host: HOST } = new URL(TEST_APP_URL)
const PASSWORD = "TimezonePassword1!"
const INVALID_TIMEZONE = "Mars/Olympus_Mons"
const VALID_TIMEZONE = "Europe/Warsaw"

const postAuth = ({
  body,
  cookie = "",
  path,
}: {
  readonly body: Record<string, unknown>
  readonly cookie?: string
  readonly path: string
}): Promise<Response> =>
  auth.handler(
    new Request(createTestRequestUrl(`${ROUTES.API.AUTH.BASE}${path}`), {
      body: JSON.stringify(body),
      headers: { [IP_ADDRESS_HEADER]: "203.0.113.10", "content-type": "application/json", cookie, origin: TEST_APP_URL },
      method: "POST",
    }),
  )

const createSignedInUser = async (): Promise<{ cookie: string; userId: string }> => {
  const context = await auth.$context
  const email = `timezone-${crypto.randomUUID()}@example.test`
  const created = await context.internalAdapter.createUser({ email, emailVerified: true, name: "Timezone Tester" }, { method: "email" })
  await context.internalAdapter.linkAccount({
    accountId: created.id,
    password: await context.password.hash(PASSWORD),
    providerId: AUTH_PROVIDER.CREDENTIAL,
    userId: created.id,
  })
  const response = await postAuth({ body: { email, password: PASSWORD }, path: ROUTES.API.AUTH.SIGN_IN_EMAIL })

  expect(response.status).toBe(HTTP_STATUS.OK)

  const cookie = response.headers
    .getSetCookie()
    .map((entry) => entry.split(";"))
    .map(([nameAndValue]) => nameAndValue)
    .join("; ")

  return { cookie, userId: created.id }
}

const signUp = async (body: Record<string, unknown>): Promise<Record<string, unknown>> => {
  const response = await postAuth({ body: { name: "Timezone Tester", password: PASSWORD, ...body }, path: ROUTES.API.AUTH.SIGN_UP_EMAIL })
  await flushWaitUntil()

  expect(response.status).toBe(HTTP_STATUS.OK)

  const { user: created } = await response.json<{ user: Record<string, unknown> }>()

  return created
}

const readTimezone = async (userId: string): Promise<string | undefined> => {
  const [row] = await db.select({ timezone: user.timezone }).from(user).where(eq(user.id, userId))

  return row?.timezone
}

describe("validated user timezone", () => {
  it("rejects an unknown timezone over HTTP without touching the stored value", async () => {
    const { cookie, userId } = await createSignedInUser()

    const response = await postAuth({ body: { timezone: INVALID_TIMEZONE }, cookie, path: ROUTES.API.AUTH.UPDATE_USER })

    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ code: "VALIDATION_ERROR" })
    await expect(readTimezone(userId)).resolves.toBe(I18N.DEFAULT_TIMEZONE)
  })

  it("rejects a null timezone through the server API", async () => {
    const { cookie, userId } = await createSignedInUser()

    await expect(auth.api.updateUser({ body: { timezone: null }, headers: new Headers({ cookie, host: HOST }) })).rejects.toMatchObject({
      body: { code: "VALIDATION_ERROR" },
      statusCode: HTTP_STATUS.BAD_REQUEST,
    })
    await expect(readTimezone(userId)).resolves.toBe(I18N.DEFAULT_TIMEZONE)
  })

  it("rejects an unknown timezone at sign-up before creating the account", async () => {
    const email = `timezone-${crypto.randomUUID()}@example.test`

    const response = await postAuth({
      body: {
        email,
        name: "Timezone Tester",
        password: PASSWORD,
        timezone: INVALID_TIMEZONE,
      },
      path: ROUTES.API.AUTH.SIGN_UP_EMAIL,
    })

    expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST)
    await expect(response.json()).resolves.toMatchObject({ code: "VALIDATION_ERROR" })
    await expect(db.select().from(user).where(eq(user.email, email))).resolves.toHaveLength(0)
  })

  it("stores a supported timezone and returns it on the session", async () => {
    const { cookie, userId } = await createSignedInUser()
    const headers = new Headers({ cookie, host: HOST })

    await expect(auth.api.updateUser({ body: { timezone: VALID_TIMEZONE }, headers })).resolves.toStrictEqual({ status: true })

    await expect(readTimezone(userId)).resolves.toBe(VALID_TIMEZONE)

    const session = await auth.api.getSession({ headers, query: { disableCookieCache: true } })

    expect(session?.user.timezone).toBe(VALID_TIMEZONE)
  })

  it("defaults the timezone at sign-up, so a repeated sign-up returns the same account shape", async () => {
    const email = `timezone-${crypto.randomUUID()}@example.test`

    const created = await signUp({ email })
    const repeated = await signUp({ email })

    expect(created["timezone"]).toBe(I18N.DEFAULT_TIMEZONE)
    expect(repeated["timezone"]).toBe(I18N.DEFAULT_TIMEZONE)
    expect(Object.keys(repeated).toSorted(codeUnitOrder)).toStrictEqual(Object.keys(created).toSorted(codeUnitOrder))
  })

  it("stores a supported timezone chosen at sign-up", async () => {
    const created = await signUp({ email: `timezone-${crypto.randomUUID()}@example.test`, timezone: VALID_TIMEZONE })

    expect(created["timezone"]).toBe(VALID_TIMEZONE)
    await expect(readTimezone(String(created["id"]))).resolves.toBe(VALID_TIMEZONE)
  })
})
