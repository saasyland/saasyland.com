import type { APIRequestContext, Browser, BrowserContext, Locator, Page } from "@playwright/test"

import authErrors from "~/messages/en-US/auth.errors.json" with { type: "json" }
import authSecurityMessages from "~/messages/en-US/auth.security.json" with { type: "json" }
import settingsMessages from "~/messages/en-US/pages.admin.settings.json" with { type: "json" }
import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { BUSINESS_LOGO_PATH_PREFIX, BUSINESS_LOGO_STORED_TYPES } from "~/src/modules/business-profile/business-profile.logo"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS, TEST_PASSWORD, TWO_FACTOR_TEST_EMAILS } from "~/e2e/data/accounts"
import { expect, expireCookieCache, test } from "~/e2e/fixtures/auth"
import { expectPasswordChangedEmail, expectVerificationEmail } from "~/e2e/fixtures/emails"
import { totpCode } from "~/e2e/fixtures/totp"
import { turnOnTestTwoFactor } from "~/e2e/fixtures/two-factor"
import { expectLeftWithoutQuestion, keepEditing, openConsoleDashboard } from "~/e2e/fixtures/unsaved-changes"
import { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL, recordRenderedLocations, RENDERED_LOCATION_KEY } from "~/e2e/pages/base-page"
import twoFactorSetupMessages from "~/messages/en-US/pages.auth.two-factor-setup.json" with { type: "json" }
import { SETTINGS_TAB, type SettingsTab } from "~/src/data/auth"

const [admin] = TEST_ACCOUNTS
const { business, logo } = settingsMessages

const NEW_PASSWORD = "AdminSettings456!"
const BACKUP_CODE_COUNT = 10
const FIREFOX_ON_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:145.0) Gecko/20100101 Firefox/145.0"
const SAFARI_ON_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1"

const LOGO_PNG = {
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAECAYAAACzzX7wAAAAEklEQVR4nGO4aWDwHx9moL0CAEhyRwG9n2cfAAAAAElFTkSuQmCC", "base64"),
  mimeType: BUSINESS_LOGO_STORED_TYPES.png,
  name: "logo.png",
}

const SAVE_LOGO = new RegExp(`^(?:${logo.upload}|${logo.replace})$`, "u")

const LOGO_SOURCE = new RegExp(`^${BUSINESS_LOGO_PATH_PREFIX}/[\\da-f-]{36}\\.(?:webp|png)$`, "u")

const ADMIN_HOME = /\/admin\/?$/u

const TWO_FACTOR_SETUP = /\/auth\/two-factor-setup(?:\?.*)?$/u

interface Browsers {
  readonly baseURL: string | undefined
  readonly browser: Browser
}

interface Device {
  readonly context: BrowserContext
  readonly page: Page
}

const clientHeaders = (): Record<string, string> => ({ "CF-Connecting-IP": `2001:db8:${crypto.randomUUID().slice(0, 4)}::` })

const section = (page: Page, title: string): Locator =>
  page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { exact: true, level: 2, name: title }) })

const twoFactorEmails = new Set<string>(TWO_FACTOR_TEST_EMAILS)

const signInWith = async (page: Page, email: string, password = TEST_PASSWORD, withCode = twoFactorEmails.has(email)): Promise<void> => {
  const authPage = new AuthPage(page)
  await page.setExtraHTTPHeaders(clientHeaders())
  await authPage.gotoSignIn()
  await authPage.emailField().fill(email)
  await authPage.passwordField().fill(password)
  await authPage.signInSubmitButton().click()
  if (withCode) {
    await authPage.completeTwoFactor()
  }
}

const openDevice = async ({ baseURL, browser }: Browsers, email: string, userAgent?: string): Promise<Device> => {
  const context = await browser.newContext({ ...(baseURL === undefined ? {} : { baseURL }), ...(userAgent === undefined ? {} : { userAgent }) })
  await context.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
  const page = await context.newPage()
  await signInWith(page, email)
  return { context, page }
}

const addAdmin = async (browsers: Browsers): Promise<string> => {
  const email = `settings-admin.${crypto.randomUUID()}@example.test`
  const { context, page } = await openDevice(browsers, admin.email)
  await expect(page).toHaveURL(ADMIN_HOME)
  await page.goto(ROUTES.ADMIN.USERS.ALL, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await new AuthPage(page).waitForAppReady()
  await page.getByRole("button", { exact: true, name: "Add user" }).click()
  const dialog = page.getByRole("dialog", { name: "Add user" })
  await dialog.getByRole("textbox", { name: "Name" }).fill("Settings Admin")
  await dialog.getByRole("textbox", { name: "Email" }).fill(email)
  await dialog.getByLabel("Password").fill(TEST_PASSWORD)
  await dialog.getByRole("button", { name: /Role/u }).click()
  await page.getByRole("option", { exact: true, name: "Admin" }).click()
  await dialog.getByRole("button", { exact: true, name: "Add user" }).click()
  await expect(page).toHaveURL(/\/admin\/users\/(?!all$)[^/]+$/u)
  await context.close()
  return email
}

const signInAsNewAdmin = async (
  { authPage, baseURL, browser, page, request }: Browsers & { authPage: AuthPage; page: Page; request: APIRequestContext },
): Promise<string> => {
  const email = await addAdmin({ baseURL, browser })
  await signInWith(page, email)
  await expect(page).toHaveURL(/\/auth\/verify-email\?.*unverified=true/u)
  await authPage.waitForAppReady()
  await page.goto((await expectVerificationEmail(request, email)).toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(TWO_FACTOR_SETUP)
  return email
}

const signInAsNewAdminWithTwoFactor = async (
  options: Browsers & { authPage: AuthPage; page: Page; request: APIRequestContext },
): Promise<string> => {
  const email = await signInAsNewAdmin(options)
  await turnOnTestTwoFactor(options.request, email)
  await expireCookieCache(options.page.context())
  twoFactorEmails.add(email)
  await options.page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(options.page).toHaveURL(ADMIN_HOME)
  return email
}

const openSettings = async (page: Page, authPage: AuthPage, tab: SettingsTab): Promise<void> => {
  await page.goto(`${ROUTES.ADMIN.SETTINGS}?tab=${tab}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await authPage.waitForAppReady()
  await authPage.waitForHydration(page.getByRole("tabpanel"))
}

const expectSignedOut = async (page: Page): Promise<void> => {
  await expireCookieCache(page.context())
  await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/auth\/sign-in/u)
}

const fillCode = async (page: Page, code: string): Promise<void> => {
  await page.getByRole("textbox", { name: /code/iu }).first().fill(code)
}

test.describe("admin security settings", () => {
  test("an admin changes their password with the current one, and only the new password signs them in", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }) => {
    const email = await signInAsNewAdminWithTwoFactor({ authPage, baseURL, browser, page, request })
    await openSettings(page, authPage, SETTINGS_TAB.SECURITY)

    const password = section(page, "Security")
    await password.getByLabel("Current password").fill(TEST_PASSWORD)
    await password.getByLabel("New password").fill(NEW_PASSWORD)
    await password.getByRole("button", { name: "Change password" }).click()
    await expect(page.getByText("Your password was changed, and every other device was signed out.")).toBeVisible()
    await expectPasswordChangedEmail(request, email)

    await page.context().clearCookies()
    await signInWith(page, email, TEST_PASSWORD, false)
    await expect(page.getByText(authErrors.invalidEmailOrPassword)).toBeVisible()
    await signInWith(page, email, NEW_PASSWORD)
    await expect(page).toHaveURL(ADMIN_HOME)
  })

  test("a new admin is sent from the console to the two-factor step, turns it on with a code, lands on the page they opened without a reload, and is sent back after turning it off", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }) => {
    const email = await signInAsNewAdmin({ authPage, baseURL, browser, page, request })
    await authPage.waitForAppReady()
    await expect(page.getByRole("heading", { level: 1, name: twoFactorSetupMessages.title })).toBeVisible()
    const { needs } = twoFactorSetupMessages
    await expect(page.getByRole("main").getByRole("listitem")).toHaveText([needs.app, needs.password, needs.codes])
    await page.goto(ROUTES.ADMIN.USERS.ALL, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL((url) => url.pathname === ROUTES.AUTH.TWO_FACTOR_SETUP && url.searchParams.get("redirect") === ROUTES.ADMIN.USERS.ALL)
    await authPage.waitForAppReady()
    await authPage.waitForHydration(page.getByRole("main"))
    await page.getByRole("button", { name: twoFactorSetupMessages.start }).click()

    const dialog = page.getByRole("dialog", { name: "Turn on two-factor authentication" })
    await dialog.getByLabel("Current password").fill(TEST_PASSWORD)
    await dialog.getByRole("button", { name: "Continue" }).click()
    await expect(dialog.getByRole("img", { name: "QR code for your authenticator app" })).toBeVisible()
    await expect(dialog.getByRole("textbox", { name: /code/iu })).toBeFocused()
    const setupKey = (await dialog.locator("code").innerText()).replaceAll(/\s/gu, "")
    await fillCode(page, totpCode(setupKey))
    await dialog.getByRole("button", { name: "Verify and turn on" }).click()

    const codesDialog = page.getByRole("dialog", { name: "Save your backup codes" })
    await expect(codesDialog.getByRole("listitem")).toHaveCount(BACKUP_CODE_COUNT)
    await page.evaluate(() => {
      document.documentElement.dataset["e2eKept"] = "true"
    })
    await codesDialog.getByRole("button", { name: "I've saved them" }).click()
    await expect(page).toHaveURL(ROUTES.ADMIN.USERS.ALL)
    await expect(page.getByText(authSecurityMessages.twoFactor.consoleOpen)).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("data-e2e-kept", "true")

    const withCode = await openDevice({ baseURL, browser }, email)
    await expect(withCode.page).toHaveURL(/\/auth\/two-factor/u)
    await new AuthPage(withCode.page).waitForAppReady()
    await fillCode(withCode.page, totpCode(setupKey))
    await withCode.page.getByTestId("two-factor-form-submit-button").click()
    await expect(withCode.page).toHaveURL(ADMIN_HOME)
    await withCode.context.close()

    await openSettings(page, authPage, SETTINGS_TAB.SECURITY)
    const consoleTwoFactor = section(page, "Security")
    await consoleTwoFactor.getByRole("button", { name: "Turn off" }).click()
    const disable = page.getByRole("dialog", { name: "Turn off two-factor authentication" })
    await disable.getByLabel("Current password").fill(TEST_PASSWORD)
    await disable.getByRole("button", { name: "Turn off" }).click()
    await expect(page.getByText("Two-factor authentication is off.")).toBeVisible()
    await page.goto(ROUTES.ADMIN.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(TWO_FACTOR_SETUP)

    const withoutCode = await openDevice({ baseURL, browser }, email)
    await expect(withoutCode.page).toHaveURL(TWO_FACTOR_SETUP)
    await withoutCode.context.close()
  })

  test("an admin signs out one other device, then every other device, and stays signed in here", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }) => {
    const email = await signInAsNewAdminWithTwoFactor({ authPage, baseURL, browser, page, request })
    const firefox = await openDevice({ baseURL, browser }, email, FIREFOX_ON_WINDOWS)
    const iphone = await openDevice({ baseURL, browser }, email, SAFARI_ON_IPHONE)
    await expect(firefox.page).toHaveURL(ADMIN_HOME)
    await expect(iphone.page).toHaveURL(ADMIN_HOME)

    await openSettings(page, authPage, SETTINGS_TAB.SESSIONS)
    const sessions = section(page, "Sessions")
    await expect(sessions.getByRole("listitem")).toHaveCount(3)
    await sessions.getByRole("button", { name: "Sign out Firefox on Windows" }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: "Sign out", exact: true }).click()
    await expect(page.getByText("That device is signed out.")).toBeVisible()
    await expect(sessions.getByRole("listitem")).toHaveCount(2)
    await expectSignedOut(firefox.page)
    await iphone.page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(iphone.page).toHaveURL(ADMIN_HOME)

    await sessions.getByRole("button", { name: "Sign out other devices" }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: "Sign out other devices" }).click()
    await expect(page.getByText("Every other device is signed out.")).toBeVisible()
    await expect(sessions.getByText("No other device is signed in.")).toBeVisible()
    await expectSignedOut(iphone.page)
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page).toHaveURL(/\/admin\/settings/u)
    await firefox.context.close()
    await iphone.context.close()
  })
})

test.describe("admin business settings", () => {
  test("the admin is asked before leaving unsaved business details or closing the tab, keeps editing them, and leaves without a question once they match what is saved", async ({
    appPage,
    authPage,
    page,
  }) => {
    await authPage.signIn(admin.email)
    await expect(page).toHaveURL(ADMIN_HOME)
    await page.goto(`${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS_TAB.BUSINESS}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const name = page.getByRole("textbox", { name: business.name })
    const saved = await name.inputValue()
    const edited = `${saved} ${crypto.randomUUID().slice(0, 8)}`

    await name.fill(edited)
    await openConsoleDashboard(page)
    await keepEditing(page)
    await expect(name).toHaveValue(edited)

    const closing = page.waitForEvent("dialog")
    await page.close({ runBeforeUnload: true })
    const question = await closing
    expect(question.type()).toBe("beforeunload")
    await question.dismiss()
    await expect(name).toHaveValue(edited)

    await name.fill(saved)
    await openConsoleDashboard(page)
    await expectLeftWithoutQuestion(page)
  })

  test("the admin saves the business profile, and uploads, replaces and removes its logo", async ({ appPage, authPage, page }) => {
    const suffix = crypto.randomUUID().slice(0, 8)
    const profile = {
      address: `${suffix} Example Street\n00-001 Warsaw`,
      name: `Example Studio ${suffix}`,
      supportEmail: `support.${suffix}@example.test`,
    }
    await authPage.signIn(admin.email)
    await expect(page).toHaveURL(ADMIN_HOME)
    await page.goto(`${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS_TAB.BUSINESS}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    await page.getByRole("textbox", { name: business.name }).fill(profile.name)
    await page.getByRole("textbox", { name: business.supportEmail }).fill(profile.supportEmail)
    await page.getByRole("textbox", { name: business.address }).fill(profile.address)
    await page.getByRole("button", { name: business.save }).click()
    await expect(page.getByText(business.saved)).toBeVisible()

    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(page.getByRole("textbox", { name: business.name })).toHaveValue(profile.name)
    await expect(page.getByRole("textbox", { name: business.supportEmail })).toHaveValue(profile.supportEmail)
    await expect(page.getByRole("textbox", { name: business.address })).toHaveValue(profile.address)

    const preview = page.getByRole("img", { name: logo.preview.replace("{name}", profile.name) })
    await page.locator("input[type=file]").setInputFiles(LOGO_PNG)
    await page.getByRole("button", { name: SAVE_LOGO }).click()
    await expect(page.getByText(logo.uploaded)).toBeVisible()
    await expect(preview).toHaveAttribute("src", LOGO_SOURCE)
    await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)
    const first = (await preview.getAttribute("src")) ?? ""
    const served = await page.request.get(first)
    expect(served.status()).toBe(HTTP_STATUS.OK)
    expect(served.headers()["cache-control"]).toBe("public, max-age=31536000, immutable")

    await page.locator("input[type=file]").setInputFiles(LOGO_PNG)
    await page.getByRole("button", { name: logo.replace }).click()
    await expect(preview).not.toHaveAttribute("src", first)
    await expect(preview).toHaveAttribute("src", LOGO_SOURCE)
    const second = (await preview.getAttribute("src")) ?? ""
    expect((await page.request.get(second)).status()).toBe(HTTP_STATUS.OK)

    await page.getByRole("button", { name: logo.remove }).click()
    await page.getByRole("alertdialog").getByRole("button", { name: logo.removeDialog.confirm }).click()
    await expect(page.getByText(logo.removed)).toBeVisible()
    await expect(preview).toHaveCount(0)
    await expect(page.getByRole("button", { name: logo.upload })).toBeVisible()
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(preview).toHaveCount(0)
  })
})
