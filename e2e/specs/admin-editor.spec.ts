import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

import { expect, expireCookieCache, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { openSignedInDevice } from "~/e2e/fixtures/devices"
import { headersWithoutCookies, readCarrying, serverErrorCode } from "~/e2e/fixtures/server-functions"
import { confirmAfterSignIn } from "~/e2e/fixtures/sign-up"
import { turnOnTestTwoFactor } from "~/e2e/fixtures/two-factor"
import { createUser } from "~/e2e/fixtures/users"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import navigationAuthMessages from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import navigationCoursesMessages from "~/messages/en-US/navigation.courses.json" with { type: "json" }
import navigationNewsletterMessages from "~/messages/en-US/navigation.newsletter.json" with { type: "json" }
import navigationPostEditorMessages from "~/messages/en-US/navigation.post-editor.json" with { type: "json" }
import blogMessages from "~/messages/en-US/pages.admin.blog.json" with { type: "json" }
import coursesMessages from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import newsletterMessages from "~/messages/en-US/pages.admin.newsletter.json" with { type: "json" }
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import sidebarMessages from "~/messages/en-US/pages.admin.sidebar.json" with { type: "json" }
import twoFactorSetupMessages from "~/messages/en-US/pages.auth.two-factor-setup.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

test("an editor turns on two-factor authentication before the console opens, works on the courses, the newsletter and the blog, and the other admin pages and their data stay closed", async ({
  appPage,
  browser,
  origin,
  page,
  request,
}) => {
  const coursesPath = ROUTES.ADMIN.COURSES.INDEX
  const marker = `refused-${crypto.randomUUID()}`
  await signInAsAdmin(page)
  const { email } = await createUser({ name: "Content Editor", origin, request: page.request, role: AUTH.ROLE.EDITOR })
  await appPage.open(ROUTES.ADMIN.ORDERS.INDEX)
  const read = readCarrying({ marker, page })
  await page.getByRole("searchbox", { name: ordersMessages.filters.search }).fill(marker)
  const ordersRead = await read

  const editor = await openSignedInDevice({ browser, email })

  await test.step("the console opens for the editor only after two-factor authentication", async () => {
    await confirmAfterSignIn({ authPage: editor.authPage, email, page: editor.page, request })
    await expect(editor.page).toHaveURL((url) => url.pathname === ROUTES.AUTH.TWO_FACTOR_SETUP)
    await editor.authPage.waitForAppReady()
    await editor.page.goto(coursesPath, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(editor.page).toHaveURL(
      (url) => url.pathname === ROUTES.AUTH.TWO_FACTOR_SETUP && url.searchParams.get("redirect") === coursesPath,
    )
    await editor.authPage.waitForAppReady()
    await expect(editor.page.getByRole("heading", { level: 1, name: twoFactorSetupMessages.title })).toBeVisible()
    await turnOnTestTwoFactor({ email, request })
    await expireCookieCache(editor.context)
    await editor.page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await editor.authPage.waitForAppReady()
  })

  await test.step("the menu lists the editor's pages, and every other page leads back to the dashboard", async () => {
    const sidebar = editor.page.getByRole("navigation", { name: sidebarMessages.navigationLabel })
    await expect(sidebar.getByRole("link")).toHaveText([
      navigationAuthMessages.admin.dashboard,
      navigationCoursesMessages.admin.courses,
      navigationNewsletterMessages.admin.newsletter,
      navigationPostEditorMessages.admin.blog,
      navigationAuthMessages.admin.settings,
    ])
    for (const path of [
      ROUTES.ADMIN.ANALYTICS,
      ROUTES.ADMIN.ORDERS.INDEX,
      ROUTES.ADMIN.PRODUCTS,
      ROUTES.ADMIN.USERS.ALL,
      ROUTES.ADMIN.USERS.AUDIT_LOG,
    ]) {
      await editor.page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(editor.page).toHaveURL(/\/admin\/?$/u)
    }
  })

  await test.step("the courses, the newsletter and the blog open", async () => {
    for (const { path, title } of [
      { path: coursesPath, title: coursesMessages.title },
      { path: ROUTES.ADMIN.NEWSLETTER.INDEX, title: newsletterMessages.title },
      { path: ROUTES.ADMIN.BLOG.INDEX, title: blogMessages.title },
    ]) {
      await editor.page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(editor.page).toHaveURL(new RegExp(`${path}/?$`, "u"))
      await expect(editor.page.getByRole("heading", { exact: true, level: 1, name: title })).toBeVisible()
    }
  })

  const refused = await editor.context.request.get(ordersRead.url(), { headers: { ...headersWithoutCookies(ordersRead), origin } })
  expect(await serverErrorCode(refused)).toBe(ERROR_CODES.FORBIDDEN)
  await editor.context.close()
})
