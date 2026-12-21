import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import { THEME } from "~/src/modules/_core/constants/theme"

import { TEST_ACCOUNTS, TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { workspacePages } from "~/e2e/data/pages"
import { PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { expect, signInThroughTheApi, test } from "~/e2e/fixtures/auth"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { APP_NAVIGATION_WAIT_UNTIL, openInNewTab } from "~/e2e/pages/base-page"
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const PAGE_AUDIT_TIMEOUT_MS = 10_000

const POLISH_PREFIX = "/pl-PL"

const PREFERENCES = [
  { expected: "dark", stored: "dark", system: "light" },
  { expected: "light", stored: "light", system: "dark" },
  { expected: "dark", stored: "system", system: "dark" },
  { expected: "dark", stored: null, system: "dark" },
] as const

for (const preference of PREFERENCES) {
  test(`workspace applies ${preference.stored ?? "default"} theme before hydration with ${preference.system} system preference`, async ({
    origin,
    page,
  }) => {
    await page.emulateMedia({ colorScheme: preference.system })
    if (preference.stored !== null) {
      await page.context().addCookies([{ name: THEME.COOKIE_NAME, url: origin, value: preference.stored }])
    }

    await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        const body = document.querySelector("body")
        if (body) {
          body.dataset["themeBeforeBody"] = document.documentElement.style.colorScheme
          observer.disconnect()
        }
      })
      observer.observe(document, { childList: true, subtree: true })
    })
    await page.route("**/*", (route) =>
      route.request().resourceType() === "script" ? route.fulfill({ body: "", contentType: "text/javascript" }) : route.continue(),
    )
    await signInThroughTheApi({ email: TEST_ADMIN.email, origin, request: page.request })
    for (const path of ["/app", "/admin"]) {
      await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(page).toHaveURL(new RegExp(`${path}/?$`, "u"))
      await expect(page.locator("body")).toHaveAttribute("data-theme-before-body", preference.expected)
      await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${preference.expected}\\b`, "u"))
      await expect(page.locator("html")).toHaveCSS("color-scheme", preference.expected)
      await expect(page.getByRole("heading").first()).toBeVisible()
    }
  })
}

for (const account of TEST_ACCOUNTS) {
  test(`${account.role} can sign in and load the permitted workspace`, async ({ appPage, authPage, context, page }, testInfo) => {
    const errors: string[] = []
    context.on("weberror", (webError) => errors.push(webError.error().message))
    await authPage.signIn(account.email)
    const workspace = account.role === ROLE_CODES.ADMIN ? "/admin" : "/app"
    await expect(page).toHaveURL(new RegExp(`${workspace}/?$`, "u"))
    await appPage.waitForAppReady()
    await expect(page.getByRole("heading").first()).toBeVisible()
    await expect(authPage.signInSubmitButton()).toHaveCount(0)

    if (account.role === ROLE_CODES.ADMIN) {
      await waitForHydration(page.getByRole("main"))
      await page.getByRole("button", { name: new RegExp(account.email, "u") }).click()
      await page.getByRole("menuitem", { exact: true, name: "Customer workspace" }).click()
      await expect(page).toHaveURL(/\/app\/?$/u)
      await appPage.waitForAppReady()
      const appNavigation = page.getByRole("navigation", { exact: true, name: "App navigation" })
      await appNavigation.getByRole("link", { exact: true, name: "Admin console" }).click()
      await expect(page).toHaveURL(/\/admin\/?$/u)
    }

    if (account.role === ROLE_CODES.CUSTOMER) {
      await expect(page.getByRole("heading", { exact: true, name: "Overview" })).toBeVisible()
      await expect(page.getByRole("link", { exact: true, name: "Admin console" })).toHaveCount(0)
      const navigation = page.getByRole("navigation", { exact: true, name: "App navigation" })
      await expect(navigation.getByRole("link", { exact: true, name: "Overview" })).toHaveAttribute("aria-current", "page")
      await expect(page.getByRole("region", { exact: true, name: "Your account" })).toContainText(account.email)
      await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-overview-desktop.png") })
      await page.emulateMedia({ colorScheme: "dark" })
      await expect(page.locator("html")).toHaveClass(/dark/u)
      await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-overview-desktop-dark.png") })
      await page.emulateMedia({ colorScheme: "light" })
      await expect(page.locator("html")).toHaveClass(/light/u)

      await navigation.getByRole("link", { exact: true, name: "Settings" }).click()
      await expect(page).toHaveURL(/\/app\/settings$/u)
      await expect(navigation.getByRole("link", { exact: true, name: "Settings" })).toHaveAttribute("aria-current", "page")
      await expect(page.getByRole("heading", { exact: true, level: 1, name: "Settings" })).toBeVisible()
      await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-settings-desktop.png") })

      await navigation.getByRole("link", { exact: true, name: "Overview" }).click()
      await expect(page).toHaveURL(/\/app\/?$/u)
      await expect(navigation.getByRole("link", { exact: true, name: "Overview" })).toHaveAttribute("aria-current", "page")
    }

    if (account.role === ROLE_CODES.CUSTOMER) {
      const { tab: polish } = await openInNewTab({ context, path: "/pl-PL/app" })
      await expect(polish.getByRole("heading").first()).toBeVisible()
      const navigation = polish.getByRole("navigation", { exact: true, name: "Nawigacja aplikacji" })
      await expect(navigation.getByRole("link", { exact: true, name: "Przegląd" })).toHaveAttribute("aria-current", "page")
      await navigation.getByRole("link", { exact: true, name: "Ustawienia" }).click()
      await expect(polish).toHaveURL(/\/pl-PL\/app\/settings$/u)
      await expect(navigation.getByRole("link", { exact: true, name: "Ustawienia" })).toHaveAttribute("aria-current", "page")
      await expect(polish.getByRole("heading", { exact: true, level: 1, name: "Ustawienia" })).toBeVisible()
      await polish.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-settings-polish.png") })
      await polish.close()

      const { tab: redirected } = await openInNewTab({ context, path: "/admin" })
      await expect(redirected).toHaveURL(/\/app\/?$/u)
      await redirected.close()
    }

    expect(errors).toEqual([])
  })

  for (const { heading = "", path } of workspacePages(account.role)) {
    test(`${account.role} opens ${path} without an error`, async ({ appPage, context, origin, page }) => {
      const errors: string[] = []
      context.on("weberror", (webError) => errors.push(webError.error().message))
      await signInThroughTheApi({ email: account.email, origin, request: page.request })

      await appPage.open(path)
      await expect(page.getByRole("heading").first()).toBeVisible()
      await expect(page.getByRole("alert").filter({ hasText: "Something went wrong" })).toHaveCount(0)
      await expect(page.getByText("Page not found", { exact: true })).toHaveCount(0)
      if (heading.length > 0) {
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading)
      }

      expect(errors).toEqual([])
    })
  }
}

for (const account of TEST_ACCOUNTS) {
  test(`the wordmark takes ${account.role} from the workspace to the home page, in English and in Polish`, async ({
    appPage,
    authPage,
    landingPage,
    page,
  }) => {
    const workspace = account.role === ROLE_CODES.ADMIN ? ROUTES.ADMIN.SETTINGS : ROUTES.APP.SETTINGS.INDEX
    await authPage.signIn(account.email)
    await appPage.waitForAppReady()

    for (const prefix of ["", POLISH_PREFIX]) {
      const response = await appPage.open(`${prefix}${workspace}`)
      expect(response?.ok()).toBe(true)
      const wordmark = page.getByRole("link", { exact: true, name: APP_NAME })
      await expect(wordmark).toHaveAttribute("href", prefix.length > 0 ? prefix : ROUTES.HOME)
      await wordmark.click()
      await expect(page).toHaveURL((url) => url.pathname === (prefix.length > 0 ? prefix : ROUTES.HOME))
      await appPage.waitForAppReady()
      await expect(landingPage.heroHeading()).toBeVisible()
    }
  })
}

test("customer can use the mobile app sidebar and signing out protects both app pages", async ({ appPage, authPage, page }, testInfo) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.setViewportSize(PHONE_VIEWPORT)
  await authPage.signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(/\/app\/?$/u)
  await appPage.waitForAppReady()
  await expect(page.getByRole("heading", { exact: true, name: "Overview" })).toBeVisible()
  await expect(authPage.signInSubmitButton()).toHaveCount(0)

  const sidebar = page.getByRole("dialog", { exact: true, name: "Sidebar" })
  const trigger = page.getByRole("button", { exact: true, name: "Toggle Sidebar" })
  await expect(sidebar).not.toBeVisible()
  await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-overview-mobile.png") })
  await page.emulateMedia({ colorScheme: "dark" })
  await expect(page.locator("html")).toHaveClass(/dark/u)
  await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-overview-mobile-dark.png") })
  await trigger.click()
  await expect(sidebar).toBeVisible()
  await expect(sidebar).toBeInViewport({ ratio: 1 })
  await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-sidebar-mobile.png") })
  await sidebar.getByRole("link", { exact: true, name: "Settings" }).click()
  await expect(page).toHaveURL(/\/app\/settings$/u)
  await expect(sidebar).not.toBeVisible()
  await expect(page.getByRole("heading", { exact: true, level: 1, name: "Settings" })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-settings-mobile.png") })

  await trigger.click()
  await expect(sidebar).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(sidebar).not.toBeVisible()
  await expect(trigger).toBeFocused()

  await trigger.click()
  await sidebar.getByRole("button", { exact: true, name: "Sign out" }).click()
  await expect(page).toHaveURL(/\/auth\/sign-in$/u)
  await appPage.waitForAppReady()
  await expect(authPage.signInSubmitButton()).toBeEnabled()
  for (const path of ["/app", "/app/settings"]) {
    await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(`/auth/sign-in?redirect=${encodeURIComponent(path)}`)
    await appPage.waitForAppReady()
    await expect(authPage.signInSubmitButton()).toBeEnabled()
  }

  expect(errors).toEqual([])
})

for (const account of TEST_ACCOUNTS) {
  for (const colorScheme of COLOR_SCHEMES) {
    test(`${account.role} workspace pages meet WCAG 2.2 AA in the ${colorScheme} theme`, async ({ authPage, page }) => {
      const paths = workspacePages(account.role).map(({ path }) => path)
      test.setTimeout(Math.max(test.info().timeout, paths.length * PAGE_AUDIT_TIMEOUT_MS))
      await page.emulateMedia({ colorScheme })
      await authPage.signIn(account.email)
      await expect(authPage.signInSubmitButton()).toHaveCount(0)

      const violations: Record<string, string[]> = {}
      for (const path of paths) {
        const response = await authPage.open(path)
        expect(response?.ok()).toBe(true)
        violations[path] = await accessibilityViolations(page)
      }

      expect(violations).toEqual(Object.fromEntries(paths.map((path) => [path, []])))
    })
  }
}
