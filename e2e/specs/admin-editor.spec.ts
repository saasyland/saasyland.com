import type { Request } from "@playwright/test"
import * as zod from "zod"

import { LOCAL_SERVER_ORIGIN } from "~/src/platform/local-server"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { expect, expireCookieCache, test } from "~/e2e/fixtures/auth"
import { expectVerificationEmail } from "~/e2e/fixtures/emails"
import { turnOnTestTwoFactor } from "~/e2e/fixtures/two-factor"
import { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL, recordRenderedLocations, RENDERED_LOCATION_KEY } from "~/e2e/pages/base-page"
import navigationAuthMessages from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import navigationCoursesMessages from "~/messages/en-US/navigation.courses.json" with { type: "json" }
import navigationNewsletterMessages from "~/messages/en-US/navigation.newsletter.json" with { type: "json" }
import navigationPostEditorMessages from "~/messages/en-US/navigation.post-editor.json" with { type: "json" }
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import sidebarMessages from "~/messages/en-US/pages.admin.sidebar.json" with { type: "json" }
import twoFactorSetupMessages from "~/messages/en-US/pages.auth.two-factor-setup.json" with { type: "json" }
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"

const [admin] = TEST_ACCOUNTS

const SERVER_FUNCTION_PATH = "/_serverFn/"

const createdUserSchema = zod.object({ user: zod.object({ id: zod.string() }) })

const serverErrorSchema = zod.object({
  p: zod.object({ v: zod.tuple([zod.object({ s: zod.object({ message: zod.object({ s: zod.string() }) }) })]) }),
})

const clientHeaders = (origin: string): Record<string, string> => ({
  [IP_ADDRESS_HEADER]: ownAddress(),
  Origin: origin,
})

test("an editor turns on two-factor authentication before the console opens, works on the courses, the newsletter and the blog, and the other admin pages and their data stay closed", async ({
  appPage,
  authPage,
  baseURL,
  browser,
  page,
  request,
}) => {
  const origin = baseURL ?? LOCAL_SERVER_ORIGIN
  const email = `editor.${crypto.randomUUID()}@example.test`
  const marker = `refused-${crypto.randomUUID()}`
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await appPage.waitForAppReady()
  const created = await page.request.post("/api/auth/admin/create-user", {
    data: { email, name: "Content Editor", password: TEST_PASSWORD, role: ROLE_CODES.EDITOR },
    headers: clientHeaders(origin),
  })
  expect(created.ok()).toBe(true)
  expect(createdUserSchema.safeParse(await created.json()).success).toBe(true)
  await page.goto(ROUTES.ADMIN.ORDERS, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const read = page.waitForRequest((sent: Request) => sent.url().includes(SERVER_FUNCTION_PATH) && decodeURIComponent(sent.url()).includes(marker))
  await page.getByRole("searchbox", { name: ordersMessages.filters.search }).fill(marker)
  const ordersRead = await read
  const headers = Object.fromEntries(Object.entries(ordersRead.headers()).filter(([header]) => header !== "cookie"))

  const context = await browser.newContext(baseURL === undefined ? {} : { baseURL })
  await context.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
  const editor = await context.newPage()
  const editorAuth = new AuthPage(editor)
  await editorAuth.signIn(email)
  await expect(editor).toHaveURL(/\/auth\/verify-email\?.*unverified=true/u)
  await editorAuth.waitForAppReady()
  await editor.goto((await expectVerificationEmail({ request, recipient: email })).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(editor).toHaveURL((url) => url.pathname === ROUTES.AUTH.TWO_FACTOR_SETUP)
  await editorAuth.waitForAppReady()
  await editor.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(editor).toHaveURL(
    (url) => url.pathname === ROUTES.AUTH.TWO_FACTOR_SETUP && url.searchParams.get("redirect") === ROUTES.ADMIN.COURSES.INDEX,
  )
  await editorAuth.waitForAppReady()
  await expect(editor.getByRole("heading", { level: 1, name: twoFactorSetupMessages.title })).toBeVisible()
  await turnOnTestTwoFactor({ request, email })
  await expireCookieCache(editor.context())
  await editor.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await editorAuth.waitForAppReady()

  const sidebar = editor.getByRole("navigation", { name: sidebarMessages.navigationLabel })
  await expect(sidebar.getByRole("link")).toHaveText([
    navigationAuthMessages.admin.dashboard,
    navigationCoursesMessages.admin.courses,
    navigationNewsletterMessages.admin.newsletter,
    navigationPostEditorMessages.admin.blog,
    navigationAuthMessages.admin.settings,
  ])
  for (const path of [ROUTES.ADMIN.ANALYTICS, ROUTES.ADMIN.ORDERS, ROUTES.ADMIN.PRODUCTS, ROUTES.ADMIN.USERS.ALL, ROUTES.ADMIN.USERS.AUDIT_LOG]) {
    await editor.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(editor).toHaveURL(/\/admin\/?$/u)
  }
  await editor.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(editor).toHaveURL(new RegExp(`${ROUTES.ADMIN.COURSES.INDEX}/?$`, "u"))
  await editor.goto(ROUTES.ADMIN.NEWSLETTER.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(editor).toHaveURL(new RegExp(`${ROUTES.ADMIN.NEWSLETTER.INDEX}/?$`, "u"))

  const refused = await context.request.get(ordersRead.url(), { headers: { ...headers, origin } })
  expect(serverErrorSchema.parse(await refused.json()).p.v[0].s.message.s).toBe(ERROR_CODES.FORBIDDEN)
  await context.close()
})
