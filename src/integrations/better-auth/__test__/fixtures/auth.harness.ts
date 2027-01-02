import { env } from "cloudflare:workers"

import { eq } from "drizzle-orm"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"

import { present } from "~/src/lib/testing/lib/present"
import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { encryptedTestTwoFactor } from "~/e2e/data/two-factor"
import { APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const AUTH_TEST_PASSWORD = "SecretPass1!"

const OCTET = 256
const RESET_TOKEN = /\/reset-password\/(?<token>[^/]+)$/u
const LINK = /href="(?<href>[^"]+)"/gu

const clientNumbers = Array.from({ length: OCTET ** 2 }).keys()

export const createTestAccount = (): Testing["account"] => ({
  email: `user-${crypto.randomUUID()}@example.test`,
  name: "Test User",
  password: AUTH_TEST_PASSWORD,
})

export const nextClientAddress = (): string => {
  const { value: client = 0 } = clientNumbers.next()

  return `198.18.${Math.floor(client / OCTET)}.${client % OCTET}`
}

interface Browser {
  readonly cookie?: string
  readonly ip?: string
}

export const browserHeaders = ({ cookie = "", ip = nextClientAddress() }: Browser = {}): Headers =>
  new Headers({ [HTTP.HEADER.IP_ADDRESS]: ip, cookie, host: new URL(TESTING.APP_URL).host, origin: TESTING.APP_URL })

const COOKIE_CACHE = `${APP_SLUG}.session_data`

export const sessionCookie = ({ cookieCache = false, response }: { readonly cookieCache?: boolean; readonly response: Headers }): string =>
  response
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1).join(""))
    .filter((cookie) => cookieCache || !cookie.startsWith(`${COOKIE_CACHE}=`))
    .join("; ")

export const freshCookies = (response: Headers): string =>
  response
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1).join(""))
    .filter((cookie) => !cookie.endsWith("="))
    .join("; ")

export const withoutCookieCache = (browser: Headers): Headers => {
  const next = new Headers(browser)
  next.set(
    "cookie",
    (browser.get("cookie") ?? "")
      .split("; ")
      .filter((cookie) => !cookie.startsWith(`${COOKIE_CACHE}=`))
      .join("; "),
  )

  return next
}

export const browserRequest = ({ init = {}, pathname }: { readonly init?: RequestInit; readonly pathname: string }): Request =>
  new Request(new URL(pathname, TESTING.APP_URL), { headers: browserHeaders(), ...init })

export const postJson = ({
  body,
  browser = {},
  pathname,
}: {
  readonly body: Testing["jsonObject"]
  readonly browser?: Browser
  readonly pathname: string
}): Request => {
  const headers = browserHeaders(browser)
  headers.set("content-type", "application/json")

  return browserRequest({ init: { body: JSON.stringify(body), headers, method: HTTP.METHOD.POST }, pathname })
}

export const emailLink = ({ path, recipient }: { readonly path: string; readonly recipient: string }): URL => {
  const href = getSentEmails(recipient)
    .toReversed()
    .flatMap(({ html }) => [...html.matchAll(LINK)].map(({ groups }) => groups?.["href"]?.replaceAll("&amp;", "&") ?? ""))
    .find((link) => link.includes(path))

  return new URL(present(href))
}

export const emailToken = ({ path, recipient }: { readonly path: string; readonly recipient: string }): string =>
  testingZodSchemas.token.parse(emailLink({ path, recipient }).searchParams.get("token"))

export const resetToken = (email: string): string => {
  const link = emailLink({ path: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.RESET_PASSWORD}/`, recipient: email })

  return RESET_TOKEN.exec(link.pathname)?.groups?.["token"] ?? ""
}

export const signUp = async (account: Testing["account"] = createTestAccount()): Promise<Testing["account"]> => {
  await auth.api.signUpEmail({ body: account, headers: browserHeaders() })
  await flushWaitUntil()

  return account
}

export const verifyEmail = async ({
  browser = browserHeaders(),
  recipient,
}: {
  readonly browser?: Headers
  readonly recipient: string
}): Promise<Headers> => {
  const { headers } = await auth.api.verifyEmail({
    headers: browser,
    query: { token: emailToken({ path: ROUTES.AUTH.VERIFY_EMAIL, recipient }) },
    returnHeaders: true,
  })
  await flushWaitUntil()

  return browserHeaders({ cookie: sessionCookie({ response: headers }) })
}

export const signIn = async ({ email, password }: Pick<Testing["account"], "email" | "password">): Promise<Headers> => {
  const { headers } = await auth.api.signInEmail({ body: { email, password }, headers: browserHeaders(), returnHeaders: true })

  return browserHeaders({ cookie: sessionCookie({ response: headers }) })
}

export const findUser = async (email: string) => {
  const [row] = await db.select().from(user).where(eq(user.email, email))

  return present(row)
}

export const signUpAndVerify = async (account: Testing["account"] = createTestAccount()) => {
  await signUp(account)
  const headers = await verifyEmail({ recipient: account.email })
  const { id } = await findUser(account.email)

  return { account, headers, userId: id }
}

export const signInUnconfirmed = async (account: Testing["account"] = createTestAccount()) => {
  const signedIn = await signUpAndVerify(account)
  await db.update(user).set({ emailVerified: false }).where(eq(user.id, signedIn.userId))

  return signedIn
}

export const promoteToAdmin = async ({
  twoFactorEnabled = true,
  userId,
}: {
  readonly twoFactorEnabled?: boolean
  readonly userId: User["select"]["id"]
}): Promise<void> => {
  await db.update(user).set({ role: AUTH.ROLE.ADMIN, twoFactorEnabled }).where(eq(user.id, userId))
}

export const turnOnTwoFactor = async (userId: User["select"]["id"]): Promise<void> => {
  const { backupCodes, secret } = await encryptedTestTwoFactor(env.AUTH_SECRET)
  await db.insert(twoFactor).values({ backupCodes, id: crypto.randomUUID(), secret, userId })
  await db.update(user).set({ twoFactorEnabled: true }).where(eq(user.id, userId))
}

export const signedInAdmin = async () => {
  const admin = await signUpAndVerify()
  await promoteToAdmin({ userId: admin.userId })

  return { ...admin, cookie: present(admin.headers.get("cookie")) }
}
