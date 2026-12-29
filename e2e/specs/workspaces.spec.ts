import type { Locator, Page } from "@playwright/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { THEME } from "~/src/modules/_core/constants/theme"

import { TEST_ACCOUNTS, TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { workspacePages } from "~/e2e/data/pages"
import { PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { ADMIN_HOME, expect, signInThroughTheApi, test } from "~/e2e/fixtures/auth"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, openInNewTab } from "~/e2e/pages/base-page"
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const APP_HOME = /\/app\/?$/u

const PREFERENCES = [
  { expected: THEME.NAME.DARK, stored: THEME.NAME.DARK, system: THEME.NAME.LIGHT },
  { expected: THEME.NAME.LIGHT, stored: THEME.NAME.LIGHT, system: THEME.NAME.DARK },
  { expected: THEME.NAME.DARK, stored: THEME.NAME.SYSTEM, system: THEME.NAME.DARK },
  { expected: THEME.NAME.DARK, stored: null, system: THEME.NAME.DARK },
] as const

const appNavigation = (page: Page): Locator => page.getByRole("navigation", { exact: true, name: "App navigation" })

for (const preference of PREFERENCES) {
  test(`workspace applies ${preference.stored ?? "default"} theme before hydration with ${preference.system} system preference`, async ({
    origin,
    page,
  }) => {
    await page.emulateMedia({ colorScheme: preference.system })
    if (typeof preference.stored === "string") {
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
    for (const path of [ROUTES.APP.INDEX, ROUTES.ADMIN.INDEX]) {
      await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(page).toHaveURL(new RegExp(`${path}/?$`, "u"))
      await expect(page.locator("body")).toHaveAttribute("data-theme-before-body", preference.expected)
      await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${preference.expected}\\b`, "u"))
      await expect(page.locator("html")).toHaveCSS("color-scheme", preference.expected)
      await expect(page.getByRole("heading").first()).toBeVisible()
    }
  })
}

const signInToWorkspace = async ({
  authPage,
  email,
  home,
  page,
}: {
  readonly authPage: AuthPage
  readonly email: string
  readonly home: RegExp
  readonly page: Page
}): Promise<void> => {
  await authPage.signIn(email)
  await expect(page).toHaveURL(home)
  await authPage.waitForAppReady()
  await expect(page.getByRole("heading").first()).toBeVisible()
  await expect(authPage.signInSubmitButton()).toHaveCount(0)
}

const expectCurrent = async ({ name, navigation }: { readonly name: string; readonly navigation: Locator }): Promise<void> => {
  await expect(navigation.getByRole("link", { exact: true, name })).toHaveAttribute("aria-current", "page")
}

test("admin can sign in and load the permitted workspace", async ({ appPage, authPage, context, page }) => {
  const errors: string[] = []
  context.on("weberror", (webError) => errors.push(webError.error().message))
  await signInToWorkspace({ authPage, email: TEST_ADMIN.email, home: ADMIN_HOME, page })
  await waitForHydration(page.getByRole("main"))

  await page.getByRole("button", { name: new RegExp(TEST_ADMIN.email, "u") }).click()
  await page.getByRole("menuitem", { exact: true, name: "Customer workspace" }).click()
  await expect(page).toHaveURL(APP_HOME)
  await appPage.waitForAppReady()

  await appNavigation(page).getByRole("link", { exact: true, name: "Admin console" }).click()
  await expect(page).toHaveURL(ADMIN_HOME)
  expect(errors).toEqual([])
})

test("customer can sign in and load the permitted workspace", async ({ authPage, context, page }, testInfo) => {
  const errors: string[] = []
  context.on("weberror", (webError) => errors.push(webError.error().message))
  const navigation = appNavigation(page)

  await test.step("sign in to the overview, which names the account and offers no admin console", async () => {
    await signInToWorkspace({ authPage, email: TEST_CUSTOMER.email, home: APP_HOME, page })
    await expect(page.getByRole("heading", { exact: true, name: "Overview" })).toBeVisible()
    await expect(page.getByRole("link", { exact: true, name: "Admin console" })).toHaveCount(0)
    await expectCurrent({ name: "Overview", navigation })
    await expect(page.getByRole("region", { exact: true, name: "Your account" })).toContainText(TEST_CUSTOMER.email)
    await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-overview-desktop.png") })
  })

  await test.step("the overview follows the system's dark and light themes", async () => {
    await page.emulateMedia({ colorScheme: THEME.NAME.DARK })
    await expect(page.locator("html")).toHaveClass(/dark/u)
    await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-overview-desktop-dark.png") })
    await page.emulateMedia({ colorScheme: THEME.NAME.LIGHT })
    await expect(page.locator("html")).toHaveClass(/light/u)
  })

  await test.step("open the settings from the navigation and go back to the overview", async () => {
    await navigation.getByRole("link", { exact: true, name: "Settings" }).click()
    await expect(page).toHaveURL(/\/app\/settings$/u)
    await expectCurrent({ name: "Settings", navigation })
    await expect(page.getByRole("heading", { exact: true, level: 1, name: "Settings" })).toBeVisible()
    await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-settings-desktop.png") })

    await navigation.getByRole("link", { exact: true, name: "Overview" }).click()
    await expect(page).toHaveURL(APP_HOME)
    await expectCurrent({ name: "Overview", navigation })
  })

  await test.step("open the settings of the Polish workspace", async () => {
    const { tab } = await openInNewTab({ context, path: "/pl-PL/app" })
    const polishNavigation = tab.getByRole("navigation", { exact: true, name: "Nawigacja aplikacji" })
    await expect(tab.getByRole("heading").first()).toBeVisible()
    await expectCurrent({ name: "Przegląd", navigation: polishNavigation })
    await polishNavigation.getByRole("link", { exact: true, name: "Ustawienia" }).click()
    await expect(tab).toHaveURL(/\/pl-PL\/app\/settings$/u)
    await expectCurrent({ name: "Ustawienia", navigation: polishNavigation })
    await expect(tab.getByRole("heading", { exact: true, level: 1, name: "Ustawienia" })).toBeVisible()
    await tab.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-settings-polish.png") })
    await tab.close()
  })

  await test.step("the admin console sends the customer back to the workspace", async () => {
    const { tab } = await openInNewTab({ context, path: ROUTES.ADMIN.INDEX })
    await expect(tab).toHaveURL(APP_HOME)
    await tab.close()
  })

  expect(errors).toEqual([])
})

for (const account of TEST_ACCOUNTS) {
  for (const { heading, path } of workspacePages(account.role)) {
    test(`${account.role} opens ${path} without an error`, async ({ appPage, context, origin, page }) => {
      const errors: string[] = []
      context.on("weberror", (webError) => errors.push(webError.error().message))
      await signInThroughTheApi({ email: account.email, origin, request: page.request })

      await appPage.open(path)
      await expect(page.getByRole("heading").first()).toBeVisible()
      await expect(page.getByRole("alert").filter({ hasText: "Something went wrong" })).toHaveCount(0)
      await expect(page.getByText("Page not found", { exact: true })).toHaveCount(0)
      if (heading) {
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
    const workspace = account.role === AUTH.ROLE.ADMIN ? ROUTES.ADMIN.SETTINGS : ROUTES.APP.SETTINGS.INDEX
    await authPage.signIn(account.email)
    await appPage.waitForAppReady()

    for (const locale of [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.PL_PL]) {
      const home = localizePathname({ locale, pathname: ROUTES.HOME })
      const response = await appPage.open(localizePathname({ locale, pathname: workspace }))
      expect(response?.ok()).toBe(true)
      const wordmark = page.getByRole("link", { exact: true, name: APP_NAME })
      await expect(wordmark).toHaveAttribute("href", home)
      await wordmark.click()
      await expect(page).toHaveURL((url) => url.pathname === home)
      await appPage.waitForAppReady()
      await expect(landingPage.heroHeading()).toBeVisible()
    }
  })
}

test("customer can use the mobile app sidebar and signing out protects both app pages", async ({ appPage, authPage, page }, testInfo) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.setViewportSize(PHONE_VIEWPORT)
  const sidebar = page.getByRole("dialog", { exact: true, name: "Sidebar" })
  const trigger = page.getByRole("button", { exact: true, name: "Toggle Sidebar" })

  await test.step("sign in on a phone, with the sidebar closed, in the light and the dark theme", async () => {
    await signInToWorkspace({ authPage, email: TEST_CUSTOMER.email, home: APP_HOME, page })
    await expect(page.getByRole("heading", { exact: true, name: "Overview" })).toBeVisible()
    await expect(sidebar).not.toBeVisible()
    await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-overview-mobile.png") })
    await page.emulateMedia({ colorScheme: THEME.NAME.DARK })
    await expect(page.locator("html")).toHaveClass(/dark/u)
    await page.screenshot({ animations: "disabled", fullPage: true, path: testInfo.outputPath("app-overview-mobile-dark.png") })
  })

  await test.step("open the settings from the sidebar, which closes, on a page that fits the phone", async () => {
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
  })

  await test.step("close the sidebar with Escape, which returns the focus to its button", async () => {
    await trigger.click()
    await expect(sidebar).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(sidebar).not.toBeVisible()
    await expect(trigger).toBeFocused()
  })

  await test.step("sign out from the sidebar, after which both pages ask to sign in", async () => {
    await trigger.click()
    await sidebar.getByRole("button", { exact: true, name: "Sign out" }).click()
    await expect(page).toHaveURL(/\/auth\/sign-in$/u)
    await appPage.waitForAppReady()
    await expect(authPage.signInSubmitButton()).toBeEnabled()
    for (const path of [ROUTES.APP.INDEX, ROUTES.APP.SETTINGS.INDEX]) {
      await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await expect(page).toHaveURL(`/auth/sign-in?redirect=${encodeURIComponent(path)}`)
      await appPage.waitForAppReady()
      await expect(authPage.signInSubmitButton()).toBeEnabled()
    }
  })

  expect(errors).toEqual([])
})

for (const account of TEST_ACCOUNTS) {
  for (const { path } of workspacePages(account.role)) {
    test(`${path} meets WCAG 2.2 AA in the light and the dark theme for the ${account.role}`, async ({ appPage, origin, page }) => {
      await signInThroughTheApi({ email: account.email, origin, request: page.request })

      for (const colorScheme of COLOR_SCHEMES) {
        await page.emulateMedia({ colorScheme })
        const response = await appPage.open(path)
        expect(response?.ok()).toBe(true)
        await expect(page.locator("html")).toHaveCSS("color-scheme", colorScheme)

        expect(await accessibilityViolations(page), colorScheme).toStrictEqual([])
      }
    })
  }
}
