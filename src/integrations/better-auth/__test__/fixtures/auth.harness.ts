import { eq } from "drizzle-orm"
import * as zod from "zod"

import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { user } from "~/src/modules/user/user.schema"

import { APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const AUTH_TEST_PASSWORD = "SecretPass1!"

const OCTET = 256
const LINK = /href="(?<href>[^"]+)"/gu
const tokenSchema = zod.string().min(1)

let clients = 0

export interface TestAccount {
  readonly email: string
  readonly name: string
  readonly password: string
}

export const createTestAccount = (): TestAccount => ({
  email: `user-${crypto.randomUUID()}@example.test`,
  name: "Test User",
  password: AUTH_TEST_PASSWORD,
})

export const nextClientAddress = (): string => {
  clients += 1
  return `198.18.${String(Math.floor(clients / OCTET))}.${String(clients % OCTET)}`
}

interface Browser {
  readonly cookie?: string
  readonly ip?: string
}

export const browserHeaders = ({ cookie = "", ip = nextClientAddress() }: Browser = {}): Headers =>
  new Headers({ [IP_ADDRESS_HEADER]: ip, cookie, host: new URL(TEST_APP_URL).host, origin: TEST_APP_URL })

export const sessionCookie = (response: Headers): string =>
  response
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1).join(""))
    .join("; ")

const EXPIRED_COOKIE = /;\s*max-age=0(?:;|$)/iu

export const followCookies = (browser: Headers, response: Headers): Headers => {
  const cookies = new Map(
    (browser.get("cookie") ?? "")
      .split("; ")
      .filter(Boolean)
      .map((cookie) => [cookie.slice(0, cookie.indexOf("=")), cookie] as const),
  )
  for (const cookie of response.getSetCookie()) {
    const [pair = ""] = cookie.split(";", 1)
    const name = pair.slice(0, pair.indexOf("="))
    if (EXPIRED_COOKIE.test(cookie)) {
      cookies.delete(name)
    } else {
      cookies.set(name, pair)
    }
  }
  const next = new Headers(browser)
  next.set("cookie", [...cookies.values()].join("; "))
  return next
}

const COOKIE_CACHE = `${APP_SLUG}.session_data`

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

export const browserRequest = (pathname: string, init: RequestInit = {}): Request =>
  new Request(new URL(pathname, TEST_APP_URL), { headers: browserHeaders(), ...init })

export const postJson = (pathname: string, body: Record<string, unknown>, browser: Browser = {}): Request => {
  const headers = browserHeaders(browser)
  headers.set("content-type", "application/json")
  return browserRequest(pathname, { body: JSON.stringify(body), headers, method: "POST" })
}

export const emailLink = (recipient: string, path: string): URL => {
  const href = getSentEmails(recipient)
    .toReversed()
    .flatMap(({ html }) => [...html.matchAll(LINK)].map(({ groups }) => groups?.["href"]?.replaceAll("&amp;", "&") ?? ""))
    .find((link) => link.includes(path))
  if (href === undefined) {
    throw new Error(`No email to ${recipient} links to ${path}`)
  }
  return new URL(href)
}

export const emailToken = (recipient: string, path: string): string =>
  tokenSchema.parse(emailLink(recipient, path).searchParams.get("token"))

export const signUp = async (account: TestAccount = createTestAccount()): Promise<TestAccount> => {
  await auth.api.signUpEmail({ body: account, headers: browserHeaders() })
  await flushWaitUntil()
  return account
}

export const verifyEmail = async (recipient: string, browser: Headers = browserHeaders()): Promise<Headers> => {
  const { headers } = await auth.api.verifyEmail({
    headers: browser,
    query: { token: emailToken(recipient, ROUTES.AUTH.VERIFY_EMAIL) },
    returnHeaders: true,
  })
  await flushWaitUntil()
  return browserHeaders({ cookie: sessionCookie(headers) })
}

export const signIn = async ({ email, password }: Pick<TestAccount, "email" | "password">): Promise<Headers> => {
  const { headers } = await auth.api.signInEmail({ body: { email, password }, headers: browserHeaders(), returnHeaders: true })
  return browserHeaders({ cookie: sessionCookie(headers) })
}

export const findUser = async (email: string) => {
  const [row] = await db.select().from(user).where(eq(user.email, email))
  if (row === undefined) {
    throw new Error(`No user has the email ${email}`)
  }
  return row
}

export const signUpAndVerify = async (account: TestAccount = createTestAccount()) => {
  const signedUp = await signUpSignedIn(account)
  const headers = await verifyEmail(account.email, signedUp.headers)
  return { account, headers, userId: signedUp.userId }
}

export const signUpSignedIn = async (account: TestAccount = createTestAccount()) => {
  const { headers } = await auth.api.signUpEmail({ body: account, headers: browserHeaders(), returnHeaders: true })
  await flushWaitUntil()
  const { id } = await findUser(account.email)
  return { account, headers: browserHeaders({ cookie: sessionCookie(headers) }), userId: id }
}

export const promoteToAdmin = async (
  userId: string,
  { twoFactorEnabled = true }: { readonly twoFactorEnabled?: boolean } = {},
): Promise<void> => {
  await db.update(user).set({ role: ROLE_CODES.ADMIN, twoFactorEnabled }).where(eq(user.id, userId))
}
