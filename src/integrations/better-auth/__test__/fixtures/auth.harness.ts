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

const COOKIE_CACHE = `${APP_SLUG}.session_data`

export const sessionCookie = ({ cookieCache = false, response }: { readonly cookieCache?: boolean; readonly response: Headers }): string =>
  response
    .getSetCookie()
    .map((cookie) => cookie.split(";", 1).join(""))
    .filter((cookie) => cookieCache || !cookie.startsWith(`${COOKIE_CACHE}=`))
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
  new Request(new URL(pathname, TEST_APP_URL), { headers: browserHeaders(), ...init })

export const postJson = ({
  body,
  browser = {},
  pathname,
}: {
  readonly body: Record<string, unknown>
  readonly browser?: Browser
  readonly pathname: string
}): Request => {
  const headers = browserHeaders(browser)
  headers.set("content-type", "application/json")

  return browserRequest({ init: { body: JSON.stringify(body), headers, method: "POST" }, pathname })
}

export const emailLink = ({ path, recipient }: { readonly path: string; readonly recipient: string }): URL => {
  const href = getSentEmails(recipient)
    .toReversed()
    .flatMap(({ html }) => [...html.matchAll(LINK)].map(({ groups }) => groups?.["href"]?.replaceAll("&amp;", "&") ?? ""))
    .find((link) => link.includes(path))
  if (href === undefined) {
    throw new Error(`No email to ${recipient} links to ${path}`)
  }

  return new URL(href)
}

export const emailToken = ({ path, recipient }: { readonly path: string; readonly recipient: string }): string =>
  tokenSchema.parse(emailLink({ path, recipient }).searchParams.get("token"))

export const signUp = async (account: TestAccount = createTestAccount()): Promise<TestAccount> => {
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

export const signIn = async ({ email, password }: Pick<TestAccount, "email" | "password">): Promise<Headers> => {
  const { headers } = await auth.api.signInEmail({ body: { email, password }, headers: browserHeaders(), returnHeaders: true })

  return browserHeaders({ cookie: sessionCookie({ response: headers }) })
}

export const findUser = async (email: string) => {
  const [row] = await db.select().from(user).where(eq(user.email, email))
  if (row === undefined) {
    throw new Error(`No user has the email ${email}`)
  }

  return row
}

export const signUpAndVerify = async (account: TestAccount = createTestAccount()) => {
  await signUp(account)
  const headers = await verifyEmail({ recipient: account.email })
  const { id } = await findUser(account.email)

  return { account, headers, userId: id }
}

export const signInUnconfirmed = async (account: TestAccount = createTestAccount()) => {
  const signedIn = await signUpAndVerify(account)
  await db.update(user).set({ emailVerified: false }).where(eq(user.id, signedIn.userId))

  return signedIn
}

export const promoteToAdmin = async ({
  twoFactorEnabled = true,
  userId,
}: {
  readonly twoFactorEnabled?: boolean
  readonly userId: string
}): Promise<void> => {
  await db.update(user).set({ role: ROLE_CODES.ADMIN, twoFactorEnabled }).where(eq(user.id, userId))
}
